/** Where the Go API lives — decided when the server STARTS, not when the image
 *  is built, so one Docker image runs against any domain:
 *
 *    API_URL         what this server uses (can be an internal address,
 *                    e.g. http://newshub-api:8080/api/v1 on a Docker network)
 *    PUBLIC_API_URL  what readers' browsers use (the admin portal, view
 *                    counts); defaults to API_URL
 *
 *  NEXT_PUBLIC_API_URL still works as a last resort, so a Vercel deployment
 *  configured the old way keeps working unchanged. */

const FALLBACK = "http://localhost:8090/api/v1";

function clean(url: string | undefined): string | undefined {
  const trimmed = url?.trim().replace(/\/+$/, "");
  return trimmed || undefined;
}

/** Server side only. Read on every call, so it always reflects the container's env. */
export function serverApiUrl(): string {
  return clean(process.env.API_URL) ?? clean(process.env.NEXT_PUBLIC_API_URL) ?? FALLBACK;
}

/** What the browser should call. Server side only — handed out by /api/runtime-config. */
export function browserApiUrl(): string {
  return clean(process.env.PUBLIC_API_URL) ?? serverApiUrl();
}

let browserUrl: Promise<string> | null = null;

/** The API base URL wherever this runs. In the browser it is fetched once from
 *  this site's /api/runtime-config and remembered for the life of the tab. */
export function apiUrl(): Promise<string> {
  if (typeof window === "undefined") return Promise.resolve(serverApiUrl());
  browserUrl ??= fetch("/api/runtime-config", { cache: "no-store" })
    .then((response) => (response.ok ? response.json() : null))
    .then((config: { apiUrl?: string } | null) => clean(config?.apiUrl) ?? clean(process.env.NEXT_PUBLIC_API_URL) ?? FALLBACK)
    .catch(() => {
      // Let the next call try again rather than pinning a failure for the tab.
      browserUrl = null;
      return clean(process.env.NEXT_PUBLIC_API_URL) ?? FALLBACK;
    });
  return browserUrl;
}
