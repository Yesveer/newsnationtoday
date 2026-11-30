import { getBrand } from "@/lib/data/get-site-config";
import { getCategoryBySlug } from "@/lib/data/get-categories";
import { fetchArticles } from "@/lib/api/public";
import { rssResponse } from "@/lib/seo/rss";

/** One section's feed, e.g. /rss/rajya — aggregators often take feeds per
 *  section so they can file stories under the right heading. */
export const revalidate = 60;

export async function GET(_request: Request, { params }: { params: Promise<{ category: string }> }) {
  const slug = (await params).category.replace(/\.xml$/, "");
  const category = await getCategoryBySlug(slug);
  if (!category) return new Response("Not found", { status: 404 });

  const [brand, articles] = await Promise.all([getBrand(), fetchArticles({ category: slug, limit: 50 })]);
  return rssResponse({
    brand,
    title: `${category.name} — ${brand.name}`,
    description: `${category.name} की ताज़ा खबरें`,
    path: `/${category.slug}`,
    feedPath: `/rss/${category.slug}`,
    articles,
  });
}
