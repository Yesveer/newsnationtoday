import { getCategories } from "@/lib/data/get-categories";
import { getAllTopics } from "@/lib/data/get-topics";
import { SITE_URL } from "@/lib/seo/urls";
import { xml, xmlResponse } from "@/lib/seo/xml";

/** Homepage, sections, every topic page and the fixed pages. */
export const revalidate = 300;

export async function GET() {
  const [categories, topics] = await Promise.all([getCategories(), getAllTopics()]);
  const urls = [
    { loc: SITE_URL, changefreq: "always", priority: "1.0" },
    ...categories.map((category) => ({
      loc: `${SITE_URL}/${category.slug}`,
      changefreq: "hourly",
      priority: "0.8",
    })),
    ...categories.flatMap((category) =>
      (topics[category.slug] ?? []).map((topic) => ({
        loc: `${SITE_URL}/${category.slug}/topic/${encodeURIComponent(topic.slug)}`,
        changefreq: "hourly",
        priority: "0.6",
      })),
    ),
    { loc: `${SITE_URL}/videos`, changefreq: "hourly", priority: "0.6" },
    { loc: `${SITE_URL}/about`, changefreq: "monthly", priority: "0.3" },
    { loc: `${SITE_URL}/contact`, changefreq: "monthly", priority: "0.3" },
    { loc: `${SITE_URL}/faq`, changefreq: "monthly", priority: "0.2" },
  ];

  return xmlResponse(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (url) =>
      `  <url><loc>${xml(url.loc)}</loc><changefreq>${url.changefreq}</changefreq><priority>${url.priority}</priority></url>`,
  )
  .join("\n")}
</urlset>
`);
}
