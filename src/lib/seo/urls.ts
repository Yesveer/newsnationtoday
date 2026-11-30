import { siteConfig } from "@/config/site";

/** The canonical origin, no trailing slash. */
export const SITE_URL = siteConfig.url.replace(/\/+$/, "");

/** Turns a path or a relative asset URL into an absolute one — search engines
 *  and feed readers do not resolve relative URLs in structured data. */
export function absoluteUrl(pathOrUrl: string): string {
  if (!pathOrUrl) return SITE_URL;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${SITE_URL}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;
}

export function articlePath(categorySlug: string, slug: string): string {
  return `/${categorySlug}/${slug}`;
}

/** Author pages exist for real accounts only; old demo stories carry a
 *  name-derived id that has no page behind it. */
export function authorPath(authorId: string | undefined): string | null {
  return authorId && /^[a-f0-9]{24}$/i.test(authorId) ? `/author/${authorId}` : null;
}

/** Social profile links worth telling Google about — skips empty fields and
 *  the template placeholders the site shipped with. */
export function realSocialLinks(social: Record<string, string> | undefined): string[] {
  return Object.values(social ?? {})
    .map((url) => url?.trim())
    .filter((url): url is string => Boolean(url) && /^https?:\/\//i.test(url) && !/\/(@)?newshub\/?$/i.test(url));
}

/** A contact address worth publishing — never the template placeholder. */
export function realEmail(email: string | undefined): string | undefined {
  const value = email?.trim();
  return value && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value) && !/@newshub\.example$/i.test(value) ? value : undefined;
}
