/** Escapes text for XML element content and attribute values. Headlines carry
 *  "&", quotes and the odd "<" — any of them unescaped breaks the whole feed. */
export function xml(value: string | number | undefined | null): string {
  return String(value ?? "")
    // Control characters are illegal in XML 1.0 even when escaped.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function xmlResponse(body: string, contentType = "application/xml; charset=utf-8"): Response {
  return new Response(body, {
    headers: {
      "Content-Type": contentType,
      // Crawlers re-read these often; let the CDN absorb it.
      "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
    },
  });
}

/** W3C datetime, which is what sitemaps and feeds expect. */
export function isoDate(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}
