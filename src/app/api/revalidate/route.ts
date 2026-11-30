import { revalidateTag } from "next/cache";
import { CACHE_TAGS, type CacheTag } from "@/lib/api/cache-tags";

/** Called by the API the moment an editor publishes, edits or removes a story
 *  (or changes categories, topics or settings): drops the matching cached
 *  reads so the change is on the site at once, not after the cache window.
 *
 *  Guarded by REVALIDATE_SECRET, shared with the API. Without it set this
 *  endpoint refuses everything and the site simply refreshes every minute. */
const KNOWN = new Set<string>(Object.values(CACHE_TAGS));

export async function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  let tags: unknown;
  try {
    ({ tags } = (await request.json()) as { tags?: unknown });
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  const valid = Array.isArray(tags) ? tags.filter((tag): tag is CacheTag => KNOWN.has(tag)) : [];
  if (valid.length === 0) {
    return Response.json({ error: "no_known_tags" }, { status: 400 });
  }

  // `expire: 0`: the next reader gets fresh data, not a stale copy while the
  // refetch happens — what an editor expects right after pressing Publish.
  for (const tag of valid) revalidateTag(tag, { expire: 0 });
  return Response.json({ revalidated: valid, now: Date.now() });
}
