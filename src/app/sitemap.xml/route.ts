import { SITE_URL } from "@/lib/seo/urls";
import { articleSitemapCount } from "@/lib/seo/sitemap-data";
import { xml, xmlResponse } from "@/lib/seo/xml";

/** Sitemap index: the fixed pages, every story (split into files of 500, so
 *  the archive is complete — the old single sitemap stopped at 100 stories)
 *  and the Google News sitemap of the last two days. */
export const revalidate = 300;

export async function GET() {
  const count = await articleSitemapCount();
  const files = [
    `${SITE_URL}/sitemaps/pages.xml`,
    `${SITE_URL}/news-sitemap.xml`,
    ...Array.from({ length: count }, (_, index) => `${SITE_URL}/sitemaps/articles/${index + 1}.xml`),
  ];

  return xmlResponse(`<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${files.map((file) => `  <sitemap><loc>${xml(file)}</loc></sitemap>`).join("\n")}
</sitemapindex>
`);
}
