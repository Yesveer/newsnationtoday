import type { ArticleWithRelations } from "@/types/article";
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
async function get<T>(path: string, tag: CacheTag | null): Promise<T | null> {
  try {
    const response = await fetch(
      `${await apiUrl()}${path}`,
      tag ? { next: { revalidate: CACHE_SECONDS, tags: [tag] } } : { cache: "no-store" },
    );
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    // The API being down must not take the website down with it.
    return null;
  }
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
  const data = await get<{ categories: ApiCategory[] }>("/public/categories", CACHE_TAGS.categories);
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
export async function fetchTopics(categorySlug: string): Promise<Topic[]> {
  const data = await get<{ topics: ApiTopic[] }>(
    `/public/topics?category=${encodeURIComponent(categorySlug)}`,
    CACHE_TAGS.topics,
  );
  return (data?.topics ?? []).map((topic) => ({
    slug: topic.slug,
    name: topic.name,
    nameEn: topic.nameEn,
    badge: topic.badge ?? "",
    color: topic.color,
    iconUrl: topic.iconUrl,
  }));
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
  );
  return data?.author ?? null;
}

/** The key IndexNow checks at /indexnow-key.txt. */
export async function fetchIndexNowKey(): Promise<string | null> {
  const data = await get<{ key: string }>("/public/indexnow-key", CACHE_TAGS.config);
  return data?.key ?? null;
}

/** Counts a read. Called from the reader's browser (see ViewTracker): story
 *  pages are cached, so the server no longer sees every visit. */
export async function recordViewUrl(articleId: string): Promise<string> {
  return `${await apiUrl()}/public/articles/${encodeURIComponent(articleId)}/view`;
}
