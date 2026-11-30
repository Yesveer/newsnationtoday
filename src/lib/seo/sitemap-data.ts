import { fetchArticlesPage } from "@/lib/api/public";
import type { ArticleWithRelations } from "@/types/article";

/** Stories per sitemap file. Google allows 50,000; a smaller file keeps each
 *  one cheap to build (the API serves 100 at a time). */
export const ARTICLES_PER_SITEMAP = 500;
const API_PAGE = 100;

/** How many story sitemap files there are. */
export async function articleSitemapCount(): Promise<number> {
  const { total } = await fetchArticlesPage({ limit: 1 });
  return Math.max(1, Math.ceil(total / ARTICLES_PER_SITEMAP));
}

/** The stories in sitemap file `index` (1-based), newest first. */
export async function articlesForSitemap(index: number): Promise<ArticleWithRelations[]> {
  const firstApiPage = (index - 1) * (ARTICLES_PER_SITEMAP / API_PAGE) + 1;
  const pages = await Promise.all(
    Array.from({ length: ARTICLES_PER_SITEMAP / API_PAGE }, (_, offset) =>
      fetchArticlesPage({ limit: API_PAGE, page: firstApiPage + offset }),
    ),
  );
  return pages.flatMap((page) => page.articles);
}

/** Stories published since `since`, newest first, at most `max`. Pages are
 *  read one by one and the walk stops at the first older story — the feed is
 *  sorted newest-first, so a quiet day costs a single API call. */
export async function articlesSince(since: number, max: number): Promise<ArticleWithRelations[]> {
  const out: ArticleWithRelations[] = [];
  for (let page = 1; out.length < max; page++) {
    const { articles } = await fetchArticlesPage({ limit: API_PAGE, page });
    for (const article of articles) {
      const published = new Date(article.publishedAt).getTime();
      if (!Number.isFinite(published) || published < since) return out;
      out.push(article);
      if (out.length >= max) return out;
    }
    if (articles.length < API_PAGE) return out;
  }
  return out;
}

/** The newest `max` stories. */
export async function latestArticles(max: number): Promise<ArticleWithRelations[]> {
  const { articles } = await fetchArticlesPage({ limit: Math.min(max, API_PAGE) });
  return articles;
}
