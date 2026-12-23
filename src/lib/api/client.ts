/** Thin fetch wrapper around the Go API.
 *
 *  The access token lives in memory only — never localStorage — so a script on
 *  the page cannot walk off with it. The refresh token is an httpOnly cookie
 *  the browser handles for us, which is why every call sends credentials. */
// The API address is decided at run time, not build time — see base-url.ts.
import { apiUrl } from "@/lib/api/base-url";

let accessToken: string | null = null;
let refreshInFlight: Promise<boolean> | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    /** Per-field messages from the API's validation errors. */
    readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  /** Set false for login/refresh, which run before there is a token. */
  auth?: boolean;
  /** Internal: stops a refresh loop if the refreshed token is also rejected. */
  retrying?: boolean;
  signal?: AbortSignal;
}

async function parse(response: Response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, auth = true, retrying = false, signal } = options;

  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const response = await fetch(`${await apiUrl()}${path}`, {
    method,
    headers,
    credentials: "include",
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });

  // An expired access token is routine — refresh once, then replay the call.
  if (response.status === 401 && auth && !retrying) {
    const refreshed = await refreshSession();
    if (refreshed) {
      return apiFetch<T>(path, { ...options, retrying: true });
    }
  }

  const payload = await parse(response);
  if (!response.ok) {
    const error = (payload ?? {}) as { error?: string; message?: string; fields?: Record<string, string> };
    throw new ApiError(
      response.status,
      error.error ?? "request_failed",
      error.message ?? "Something went wrong",
      error.fields,
    );
  }
  return payload as T;
}

/** How far an upload has got. `sending` while the bytes go up (with a
 *  percentage); `processing` once they have all arrived and the server is
 *  storing the file — on a big video that part can take a while too. */
export interface UploadProgress {
  phase: "sending" | "processing";
  loaded: number;
  total: number;
  /** 0–100 while sending; 100 while processing. */
  percent: number;
}

/** Uploads a file as multipart form data.
 *
 *  Kept separate from `apiFetch` because the browser has to set the multipart
 *  boundary itself — adding a Content-Type header here would break the body.
 *  Uses XMLHttpRequest rather than fetch because only XHR reports upload
 *  progress, which is what lets the page show a real progress bar instead of
 *  an "Uploading…" that looks stuck on a slow connection. */
export async function apiUpload<T>(
  path: string,
  form: FormData,
  onProgress?: (progress: UploadProgress) => void,
  retrying = false,
): Promise<T> {
  const url = `${await apiUrl()}${path}`;
  const { status, payload } = await new Promise<{ status: number; payload: unknown }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.withCredentials = true;
    if (accessToken) xhr.setRequestHeader("Authorization", `Bearer ${accessToken}`);
    xhr.upload.onprogress = (event) => {
      if (!onProgress || !event.lengthComputable) return;
      const percent = Math.min(100, Math.round((event.loaded / event.total) * 100));
      onProgress({ phase: "sending", loaded: event.loaded, total: event.total, percent });
    };
    xhr.upload.onload = () => {
      // Every byte is on the server; what remains is it storing the file.
      const total = (form.get("file") as File | null)?.size ?? 0;
      onProgress?.({ phase: "processing", loaded: total, total, percent: 100 });
    };
    xhr.onload = () => {
      let body: unknown = null;
      try {
        body = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        body = null;
      }
      resolve({ status: xhr.status, payload: body });
    };
    xhr.onerror = () => reject(new ApiError(0, "network_error", "The connection dropped during the upload"));
    xhr.ontimeout = () => reject(new ApiError(0, "timeout", "The upload took too long"));
    xhr.send(form);
  });

  if (status === 401 && !retrying) {
    const refreshed = await refreshSession();
    if (refreshed) return apiUpload<T>(path, form, onProgress, true);
  }

  if (status < 200 || status >= 300) {
    const error = (payload ?? {}) as { error?: string; message?: string; fields?: Record<string, string> };
    throw new ApiError(
      status,
      error.error ?? "upload_failed",
      // The server's reason for this file ("too large", "not a supported
      // video") is more use to the person than "some fields need attention".
      error.fields?.file ?? error.message ?? (status === 413 ? "The file is too large" : "The file could not be uploaded"),
      error.fields,
    );
  }
  return payload as T;
}

/** Exchanges the refresh cookie for a new access token.
 *  Concurrent callers share one in-flight request. */
export function refreshSession(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const response = await fetch(`${await apiUrl()}/auth/refresh`, {
        method: "POST",
        credentials: "include",
      });
      if (!response.ok) {
        accessToken = null;
        return false;
      }
      const data = (await response.json()) as { accessToken?: string };
      if (!data.accessToken) {
        accessToken = null;
        return false;
      }
      accessToken = data.accessToken;
      return true;
    } catch {
      accessToken = null;
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}
