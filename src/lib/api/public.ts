import type { ArticleWithRelations } from "@/types/article";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { withoutOrphans } from "@/lib/topic-tree";
import type { Category } from "@/types/category";
import type { Topic } from "@/config/topics.config";
import { CACHE_SECONDS, CACHE_TAGS, type CacheTag } from "@/lib/api/cache-tags";
// Read when the server starts, not baked at build — see base-url.ts.
import { apiUrl } from "@/lib/api/base-url";

/** Server-side reads of the public API.
 *
 *  These run in server components, so no token is involved — the endpoints are
 *  the same ones a browser could call. If the API is unreachable the helpers
 *  return empty results and the page renders its empty state instead of
 *  crashing the whole site. */


interface ApiArticle {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  coverImageUrl: string;
  coverImageAlt?: string;
  coverVideoUrl?: string;
  reel?: { videoUrl: string; posterUrl?: string };
  placements?: { categorySlug: string; topic?: string }[];
  /** The story's videos on the newsroom's YouTube channel. */
  youtubeUrls?: string[];
  /** Finished reels of the videos inside the story body. */
  bodyReels?: { videoUrl: string; posterUrl?: string }[];
  categorySlug: string;
  topic?: string;
  type: "article" | "video" | "photo";
  status: string;
  authorId?: string;
  authorName: string;
  reviewedByName?: string;
  publishedByName?: string;
  socialLinks?: { platform: string; url: string; label?: string }[];
  tags: string[];
  isBreaking: boolean;
  isFeatured: boolean;
  videoDurationLabel?: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
  views: number;
  seo?: { metaTitle?: string; metaDescription?: string; keywords?: string };
}

interface ApiTopic {
  categorySlug: string;
  parentSlug?: string;
  slug: string;
  name: string;
  nameEn: string;
  badge?: string;
  color: string;
  iconUrl?: string;
  order: number;
}

export interface ApiCategory {
  id: string;
  slug: string;
  name: string;
  nameEn: string;
  color: string;
  iconUrl?: string;
  order: number;
  isNew: boolean;
  visible: boolean;
  createdAt: string;
  updatedAt: string;
}

/** `tag` caches the read (see cache-tags.ts); `null` means always fresh —
 *  used for reader searches, which are unique and not worth keeping. */
/** Reads from the API.
 *
 *  `required` is for reads that decide whether a page exists at all — the
 *  story, the category list, a category's topics, an author. For those, "the
 *  API could not be reached" must not turn into "this page does not exist":
 *  a 404 tells Google to drop the URL, and a news site that answers 404 for
 *  real stories every time the network hiccups loses its search traffic. So
 *  a network failure or a 5xx throws instead. Next.js then keeps serving the
 *  last good copy of the page, and a page with no copy yet answers 5xx, which
 *  Google retries rather than de-indexes. Only the API's own 404 means
 *  "not found".
 *
 *  Everything else (widgets, rails, feeds) still fails soft to `null`, so one
 *  slow read does not take a whole page down. */
async function get<T>(path: string, tag: CacheTag | null, required = false): Promise<T | null> {
  // While `next build` prerenders (in Docker there is no API to reach),
  // every read stays soft: those pages are refreshed from the API at run time.
  const strict = required && process.env.NEXT_PHASE !== PHASE_PRODUCTION_BUILD;
  let response: Response;
  try {
    response = await fetch(
      `${await apiUrl()}${path}`,
      tag ? { next: { revalidate: CACHE_SECONDS, tags: [tag] } } : { cache: "no-store" },
    );
  } catch (error) {
    if (strict) throw new Error(`API unreachable for ${path}`, { cause: error });
    return null;
  }
  if (response.status === 404) return null;
  if (!response.ok) {
    if (strict) throw new Error(`API answered ${response.status} for ${path}`);
    return null;
  }
  return (await response.json()) as T;
}

function toCategory(category: ApiCategory): Category {
  return {
    id: category.id,
    slug: category.slug,
    name: category.name,
    nameEn: category.nameEn,
    color: category.color,
    iconUrl: category.iconUrl,
    order: category.order,
    isNew: category.isNew,
    // Absent on old responses: treat as shown.
    visible: category.visible !== false,
    parentId: null,
    createdAt: category.createdAt,
    updatedAt: category.updatedAt,
  };
}

/** Builds the author object the article components expect out of the single
 *  name the API stores on a story. */
function toAuthor(article: ApiArticle) {
  const slug = article.authorName
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  return {
    id: article.authorId || slug || "newsroom",
    slug: slug || "newsroom",
    name: article.authorName,
    createdAt: article.createdAt,
    updatedAt: article.updatedAt,
  };
}

export function toArticle(article: ApiArticle, categories: Map<string, Category>): ArticleWithRelations {
  const category = categories.get(article.categorySlug) ?? {
    id: article.categorySlug,
    slug: article.categorySlug,
    name: article.categorySlug,
    order: 99,
    parentId: null,
    createdAt: article.createdAt,
    updatedAt: article.updatedAt,
  };

  return {
    id: article.id,
    slug: article.slug,
    title: article.title,
    excerpt: article.excerpt,
    bodyHtml: article.body,
    // A video story has no still of its own; the reel's poster frame is the
    // thumbnail, so cards and share previews are never blank.
    coverImageUrl: article.coverImageUrl || article.reel?.posterUrl || "",
    // `||`: an empty alt box must still describe the photo to search and screen readers.
    coverImageAlt: article.coverImageAlt || article.title,
    coverVideoUrl: article.coverVideoUrl,
    reel: article.reel,
    bodyReels: article.bodyReels ?? [],
    placements: article.placements ?? [],
    youtubeUrls: article.youtubeUrls ?? [],
    categoryId: category.id,
    authorId: article.authorId ?? "",
    reviewedByName: article.reviewedByName,
    publishedByName: article.publishedByName,
    socialLinks: article.socialLinks ?? [],
    tags: article.tags ?? [],
    status: "published",
    isFeatured: article.isFeatured,
    isBreaking: article.isBreaking,
    isVideo: article.type === "video",
    videoDurationLabel: article.videoDurationLabel,
    views: article.views ?? 0,
    topic: article.topic,
    publishedAt: article.publishedAt ?? article.createdAt,
    createdAt: article.createdAt,
    updatedAt: article.updatedAt,
    seo: {
      metaTitle: article.seo?.metaTitle,
      metaDescription: article.seo?.metaDescription,
    },
    category,
    author: toAuthor(article),
  };
}

export async function fetchCategories(): Promise<Category[]> {
  const data = await get<{ categories: ApiCategory[] }>("/public/categories", CACHE_TAGS.categories, true);
  return (data?.categories ?? []).map(toCategory);
}

async function categoryMap(): Promise<Map<string, Category>> {
  const categories = await fetchCategories();
  return new Map(categories.map((category) => [category.slug, category]));
}

export interface FeedQuery {
  category?: string;
  topic?: string;
  type?: "article" | "video" | "photo";
  featured?: boolean;
  breaking?: boolean;
  /** Only stories whose vertical cut is finished — the reels feed. */
  hasReel?: boolean;
  search?: string;
  /** Stories by one journalist (their account id). */
  author?: string;
  exclude?: string[];
  limit?: number;
  page?: number;
}

export async function fetchArticles(query: FeedQuery = {}): Promise<ArticleWithRelations[]> {
  return (await fetchArticlesPage(query)).articles;
}

/** Same feed, plus how many stories match in total — for sitemaps and
 *  paginated pages. */
export async function fetchArticlesPage(
  query: FeedQuery = {},
): Promise<{ articles: ArticleWithRelations[]; total: number }> {
  const params = new URLSearchParams();
  if (query.category) params.set("category", query.category);
  if (query.topic) params.set("topic", query.topic);
  if (query.type) params.set("type", query.type);
  if (query.featured !== undefined) params.set("featured", String(query.featured));
  if (query.breaking !== undefined) params.set("breaking", String(query.breaking));
  if (query.hasReel) params.set("hasReel", "true");
  if (query.author) params.set("author", query.author);
  if (query.search) params.set("search", query.search);
  if (query.exclude?.length) params.set("exclude", query.exclude.join(","));
  params.set("limit", String(query.limit ?? 50));
  params.set("page", String(query.page ?? 1));

  const [data, categories] = await Promise.all([
    get<{ articles: ApiArticle[]; meta?: { total?: number } }>(
      `/public/articles?${params.toString()}`,
      // A reader's search is one of a kind; everything else is a shared feed.
      query.search ? null : CACHE_TAGS.articles,
    ),
    categoryMap(),
  ]);
  return {
    articles: (data?.articles ?? []).map((article) => toArticle(article, categories)),
    total: data?.meta?.total ?? 0,
  };
}

export async function fetchArticle(
  categorySlug: string,
  slug: string,
): Promise<{ article: ArticleWithRelations; related: ArticleWithRelations[] } | null> {
  const [data, categories] = await Promise.all([
    get<{ article: ApiArticle; related: ApiArticle[] }>(
      `/public/articles/${encodeURIComponent(categorySlug)}/${encodeURIComponent(slug)}`,
      CACHE_TAGS.articles,
      true,
    ),
    categoryMap(),
  ]);
  if (!data?.article) return null;

  return {
    article: toArticle(data.article, categories),
    related: (data.related ?? []).map((item) => toArticle(item, categories)),
  };
}

/** The sub-topics a category page shows as tiles. */
function toTopic(topic: ApiTopic): Topic & { categorySlug: string } {
  return {
    categorySlug: topic.categorySlug,
    slug: topic.slug,
    parentSlug: topic.parentSlug || undefined,
    order: topic.order,
    name: topic.name,
    nameEn: topic.nameEn,
    badge: topic.badge ?? "",
    color: topic.color,
    iconUrl: topic.iconUrl,
  };
}

/** One category's visible topics, every level. */
export async function fetchTopics(categorySlug: string): Promise<Topic[]> {
  const data = await get<{ topics: ApiTopic[] }>(
    `/public/topics?category=${encodeURIComponent(categorySlug)}`,
    CACHE_TAGS.topics,
    true,
  );
  return withoutOrphans((data?.topics ?? []).map(toTopic));
}

/** Every visible topic of every category, grouped by category — for the
 *  site's navigation. */
export async function fetchAllTopics(): Promise<Record<string, Topic[]>> {
  const data = await get<{ topics: ApiTopic[] }>("/public/topics", CACHE_TAGS.topics);
  const out: Record<string, Topic[]> = {};
  for (const topic of (data?.topics ?? []).map(toTopic)) {
    (out[topic.categorySlug] ??= []).push(topic);
  }
  for (const slug of Object.keys(out)) out[slug] = withoutOrphans(out[slug]);
  return out;
}

/** The site configuration the newsroom edits in the admin portal. */
export async function fetchSiteConfig<T>(): Promise<T | null> {
  const data = await get<{ config: T }>("/public/config", CACHE_TAGS.config);
  return data?.config ?? null;
}

export interface PublicAuthor {
  id: string;
  name: string;
  desk?: string;
  area?: string;
  avatarUrl?: string;
  role: string;
}

/** A journalist's public profile — byline, desk, photo. Nothing private. */
export async function fetchAuthor(id: string): Promise<PublicAuthor | null> {
  const data = await get<{ author: PublicAuthor }>(
    `/public/authors/${encodeURIComponent(id)}`,
    CACHE_TAGS.articles,
    true,
  );
  return data?.author ?? null;
}

/** The key IndexNow checks at /indexnow-key.txt. */
export async function fetchIndexNowKey(): Promise<string | null> {
  const data = await get<{ key: string }>("/public/indexnow-key", CACHE_TAGS.config);
  return data?.key ?? null;
}

/** Where the site's page-view beacon goes (see SiteTracker). */
export async function trackVisitUrl(): Promise<string> {
  return `${await apiUrl()}/public/track`;
}

/** Counts a read. Called from the reader's browser (see ViewTracker): story
 *  pages are cached, so the server no longer sees every visit. */
export async function recordViewUrl(articleId: string): Promise<string> {
  return `${await apiUrl()}/public/articles/${encodeURIComponent(articleId)}/view`;
}
