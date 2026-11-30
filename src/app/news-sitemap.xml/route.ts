import { getBrand } from "@/lib/data/get-site-config";
import { absoluteUrl, articlePath } from "@/lib/seo/urls";
import { articlesSince } from "@/lib/seo/sitemap-data";
import { isoDate, xml, xmlResponse } from "@/lib/seo/xml";

/** Google News sitemap: stories from the last 48 hours, at most 1,000, in
 *  Google's news format. This is the fastest route into Google News and Top
 *  Stories — submit it in Search Console next to /sitemap.xml. */
export const revalidate = 60;

const WINDOW_MS = 48 * 60 * 60 * 1000;

export async function GET() {
  const [fresh, brand] = await Promise.all([articlesSince(Date.now() - WINDOW_MS, 1000), getBrand()]);

  const entries = fresh.map((article) => {
    const image = article.coverImageUrl
      ? `<image:image><image:loc>${xml(absoluteUrl(article.coverImageUrl))}</image:loc></image:image>`
      : "";
    return `  <url>
    <loc>${xml(absoluteUrl(articlePath(article.category.slug, article.slug)))}</loc>
    <news:news>
      <news:publication><news:name>${xml(brand.name)}</news:name><news:language>hi</news:language></news:publication>
      <news:publication_date>${isoDate(article.publishedAt)}</news:publication_date>
      <news:title>${xml(article.title)}</news:title>
    </news:news>${image}
  </url>`;
  });

  return xmlResponse(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${entries.join("\n")}
</urlset>
`);
}
