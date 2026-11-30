import { getBrand, getSiteSettings } from "@/lib/data/get-site-config";
import { fetchArticles } from "@/lib/api/public";
import { siteConfig } from "@/config/site";
import { rssResponse } from "@/lib/seo/rss";

/** The whole site's feed: the latest 50 stories. */
export const revalidate = 60;

export async function GET() {
  const [brand, settings, articles] = await Promise.all([getBrand(), getSiteSettings(), fetchArticles({ limit: 50 })]);
  return rssResponse({
    brand,
    title: brand.name,
    description: settings.seo?.metaDescription?.trim() || siteConfig.description,
    path: "/",
    feedPath: "/rss.xml",
    articles,
  });
}
