import { serverApiUrl } from "@/lib/api/base-url";

/** Files from a private S3 bucket, served at /media/p/… and /media/n/….
 *
 *  When the storage settings have no public URL, uploads are saved with a
 *  relative address on this site. This passes the request on to the API,
 *  which reads the object with the bucket's keys, and streams the answer back
 *  — body untouched, so a video can seek (Range) and a browser's cached copy
 *  gets a 304. Being on this domain also means `next/image` optimises them
 *  with no host to configure. */
export const dynamic = "force-dynamic";

// What a browser sends that matters to the bucket, and what comes back that
// matters to the browser.
const REQUEST_HEADERS = ["range", "if-none-match", "if-modified-since", "if-range"];
const RESPONSE_HEADERS = [
  "content-type",
  "content-length",
  "content-range",
  "accept-ranges",
  "etag",
  "last-modified",
  "cache-control",
  "content-security-policy",
];

async function proxy(request: Request, params: Promise<{ path: string[] }>, head: boolean) {
  const { path } = await params;
  // /media/p/<key> or /media/n/<destination>/<key>; nothing else exists.
  if (path.length < 2 || (path[0] !== "p" && path[0] !== "n")) {
    return new Response("Not found", { status: 404 });
  }

  const headers = new Headers();
  for (const name of REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${serverApiUrl()}/public/media/${path.map(encodeURIComponent).join("/")}`, {
      method: head ? "HEAD" : "GET",
      headers,
      cache: "no-store",
      signal: request.signal,
    });
  } catch {
    return new Response("Storage unavailable", { status: 502 });
  }

  const out = new Headers();
  for (const name of RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) out.set(name, value);
  }
  out.set("x-content-type-options", "nosniff");
  return new Response(head ? null : upstream.body, { status: upstream.status, headers: out });
}

export function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  return proxy(request, params, false);
}

export function HEAD(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  return proxy(request, params, true);
}
