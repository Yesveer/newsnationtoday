import { getBrand, getSiteSettings } from "@/lib/data/get-site-config";
import { getCategories } from "@/lib/data/get-categories";
import { fetchArticles } from "@/lib/api/public";
import { siteConfig } from "@/config/site";
import { SITE_URL, absoluteUrl, articlePath, realEmail } from "@/lib/seo/urls";

/** llms.txt — a plain-language map of the site for AI assistants (ChatGPT,
 *  Claude, Perplexity, Gemini): who we are, what we cover, where the feeds
 *  are, and the latest headlines. See https://llmstxt.org. */
export const revalidate = 300;

export async function GET() {
  const [brand, settings, categories, latest] = await Promise.all([
    getBrand(),
    getSiteSettings(),
    getCategories(),
    fetchArticles({ limit: 30 }),
  ]);
  const description = settings.seo?.metaDescription?.trim() || siteConfig.description;
  const email = realEmail(settings.contact?.email);

  const body = `# ${brand.name}

> ${brand.tagline} — ${description}

${brand.name} is a Hindi-language digital news publisher from India covering national, state (especially Uttar Pradesh) and regional news, politics, sports, entertainment and business. Stories are written and edited by our own newsroom; every story names its reporter and carries its publication and update time.

- Language: Hindi (hi-IN)
- Website: ${SITE_URL}
${email ? `- Contact: ${email}\n` : ""}- About and editorial standards: ${SITE_URL}/about

## Sections

${categories.map((category) => `- [${category.name}](${absoluteUrl(`/${category.slug}`)}): ${category.nameEn ?? category.name} news`).join("\n")}

## Feeds and sitemaps

- [All stories (RSS)](${SITE_URL}/rss.xml)
- [Google News sitemap — last 48 hours](${SITE_URL}/news-sitemap.xml)
- [Full sitemap](${SITE_URL}/sitemap.xml)

## Latest stories

${latest.map((article) => `- [${article.title}](${absoluteUrl(articlePath(article.category.slug, article.slug))}): ${article.excerpt || article.category.name}`).join("\n")}
`;

  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
