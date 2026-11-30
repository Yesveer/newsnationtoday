/** Cache tags for what the public site reads from the API.
 *
 *  Every public read is cached for a short window (pages answer in
 *  milliseconds instead of waiting on the API — speed is a ranking signal for
 *  Google's Top Stories) and grouped under one of these tags. When an editor
 *  publishes, the API calls /api/revalidate with the tag and the change is
 *  live at once. Must match newshub-backend/internal/sitenotify. */
export const CACHE_TAGS = {
  articles: "articles",
  categories: "categories",
  topics: "topics",
  config: "config",
} as const;

export type CacheTag = (typeof CACHE_TAGS)[keyof typeof CACHE_TAGS];

/** Seconds before a cached read is refetched even without a revalidate call —
 *  the safety net when the API cannot reach the site (or no secret is set). */
export const CACHE_SECONDS = 60;
