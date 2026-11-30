import type { ArticleWithRelations } from "@/types/article";
import type { Brand } from "@/config/brand";
import { siteConfig } from "@/config/site";
import { SITE_URL, absoluteUrl, articlePath } from "@/lib/seo/urls";
import { xml, xmlResponse } from "@/lib/seo/xml";

/** RSS 2.0 — read by Google News, feed readers, aggregators (Dailyhunt,
 *  NewsPoint, Inshorts-style apps) and AI assistants that follow news. */
export function rssResponse({
  brand,
  title,
  description,
  path,
  feedPath,
  articles,
}: {
  brand: Brand;
  title: string;
  description: string;
  path: string;
  feedPath: string;
  articles: ArticleWithRelations[];
}): Response {
  const items = articles.map((article) => {
    const url = absoluteUrl(articlePath(article.category.slug, article.slug));
    const image = article.coverImageUrl ? absoluteUrl(article.coverImageUrl) : null;
    return `    <item>
      <title>${xml(article.title)}</title>
      <link>${xml(url)}</link>
      <guid isPermaLink="true">${xml(url)}</guid>
      <description>${xml(article.excerpt || article.title)}</description>
      <pubDate>${new Date(article.publishedAt).toUTCString()}</pubDate>
      <dc:creator>${xml(article.author.name)}</dc:creator>
      <category>${xml(article.category.name)}</category>${
        image
          ? `
      <media:content url="${xml(image)}" medium="image" />
      <enclosure url="${xml(image)}" type="${image.endsWith(".png") ? "image/png" : image.endsWith(".webp") ? "image/webp" : "image/jpeg"}" length="0" />`
          : ""
      }
    </item>`;
  });

  return xmlResponse(
    `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>${xml(title)}</title>
    <link>${xml(absoluteUrl(path))}</link>
    <description>${xml(description)}</description>
    <language>hi-IN</language>
    <atom:link href="${xml(`${SITE_URL}${feedPath}`)}" rel="self" type="application/rss+xml" />
    <image><url>${xml(absoluteUrl(brand.logoUrl))}</url><title>${xml(title)}</title><link>${xml(absoluteUrl(path))}</link></image>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <copyright>© ${new Date().getFullYear()} ${xml(brand.name)}</copyright>
    <generator>${xml(siteConfig.url)}</generator>
${items.join("\n")}
  </channel>
</rss>
`,
    "application/rss+xml; charset=utf-8",
  );
}
