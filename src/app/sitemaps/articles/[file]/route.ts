import { absoluteUrl, articlePath } from "@/lib/seo/urls";
import { articlesForSitemap } from "@/lib/seo/sitemap-data";
import { isoDate, xml, xmlResponse } from "@/lib/seo/xml";

/** One file of the story archive, with each story's lead photo so it can
 *  also rank in Google Images. */
export const revalidate = 300;

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const index = Number(file.replace(/\.xml$/, ""));
  if (!Number.isInteger(index) || index < 1 || index > 1000) {
    return new Response("Not found", { status: 404 });
  }

  const articles = await articlesForSitemap(index);
  if (articles.length === 0 && index > 1) {
    return new Response("Not found", { status: 404 });
  }

  const entries = articles.map((article) => {
    const lastmod = isoDate(article.updatedAt) ?? isoDate(article.publishedAt);
    const image = article.coverImageUrl
      ? `<image:image><image:loc>${xml(absoluteUrl(article.coverImageUrl))}</image:loc></image:image>`
      : "";
    return `  <url><loc>${xml(absoluteUrl(articlePath(article.category.slug, article.slug)))}</loc>${
      lastmod ? `<lastmod>${lastmod}</lastmod>` : ""
    }${image}</url>`;
  });

  return xmlResponse(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${entries.join("\n")}
</urlset>
`);
}
