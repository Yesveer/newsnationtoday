/** Topics nest without limit: a category's topics form a tree through
 *  `parentSlug`. These helpers are shared by the admin portal and the site. */

export interface TreeNode {
  slug: string;
  parentSlug?: string;
  order?: number;
}

/** Direct children of `parent` ("" = the category's top level), in order.
 *  A topic whose parent no longer exists is treated as top level, so nothing
 *  is ever unreachable. */
export function childrenOf<T extends TreeNode>(topics: T[], parent = ""): T[] {
  const slugs = new Set(topics.map((topic) => topic.slug));
  return topics
    .filter((topic) => {
      const own = topic.parentSlug && slugs.has(topic.parentSlug) ? topic.parentSlug : "";
      return own === parent;
    })
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

/** The chain from the top level down to `slug`, inclusive. */
export function pathOf<T extends TreeNode>(topics: T[], slug: string | undefined): T[] {
  const bySlug = new Map(topics.map((topic) => [topic.slug, topic]));
  const path: T[] = [];
  const seen = new Set<string>();
  let current = slug ? bySlug.get(slug) : undefined;
  while (current && !seen.has(current.slug)) {
    seen.add(current.slug);
    path.unshift(current);
    current = current.parentSlug ? bySlug.get(current.parentSlug) : undefined;
  }
  return path;
}

/** `slug` and everything below it. */
export function subtreeOf<T extends TreeNode>(topics: T[], slug: string): Set<string> {
  const out = new Set<string>([slug]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const topic of topics) {
      if (topic.parentSlug && out.has(topic.parentSlug) && !out.has(topic.slug)) {
        out.add(topic.slug);
        grew = true;
      }
    }
  }
  return out;
}

/** Topics in tree order with their depth — for indented lists and selects. */
export function flattenTree<T extends TreeNode>(topics: T[], parent = "", depth = 0): { topic: T; depth: number }[] {
  return childrenOf(topics, parent).flatMap((topic) => [
    { topic, depth },
    ...flattenTree(topics, topic.slug, depth + 1),
  ]);
}

/** A readable slug from a name: "Gomti Nagar" → "gomti-nagar". */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** Drops topics that hang under a topic missing from the list. The site gets
 *  only visible topics, so a hidden topic's sub-topics must go with it rather
 *  than surface at the top level. */
export function withoutOrphans<T extends TreeNode>(topics: T[]): T[] {
  const bySlug = new Map(topics.map((topic) => [topic.slug, topic]));
  const reachable = (topic: T, seen = new Set<string>()): boolean => {
    if (!topic.parentSlug) return true;
    if (seen.has(topic.slug)) return false;
    seen.add(topic.slug);
    const parent = bySlug.get(topic.parentSlug);
    return parent ? reachable(parent, seen) : false;
  };
  return topics.filter((topic) => reachable(topic));
}
