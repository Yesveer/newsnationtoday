import type { Metadata } from "next";
import { getFeedArticles, getHeroArticles } from "@/lib/data/get-articles";
import { getBrand, getSiteSettings } from "@/lib/data/get-site-config";
import { NewsFeed } from "@/components/home/news-feed";
import { pageMetadata } from "@/lib/seo/page-metadata";

export async function generateMetadata(): Promise<Metadata> {
  const [brand, settings] = await Promise.all([getBrand(), getSiteSettings()]);
  const metadata = await pageMetadata({
    path: "/",
    description: settings.seo?.metaDescription?.trim() || undefined,
  });
  // The homepage title is the name plus the tagline — "Name | Tagline" is
  // what people search for when they look the paper up.
  return { ...metadata, title: { absolute: `${brand.name} | ${brand.tagline}` } };
}

export default async function HomePage() {
  const [heroArticles, brand] = await Promise.all([getHeroArticles(), getBrand()]);
  const articles = await getFeedArticles({
    limit: 30,
    excludeIds: heroArticles.map((article) => article.id),
  });

  return (
    <>
      {/* One <h1> per page tells search engines what the page is. The logo
          already shows the name, so it is for them and screen readers only. */}
      <h1 className="sr-only">
        {brand.name} — {brand.tagline}
      </h1>
      <NewsFeed articles={articles} />
    </>
  );
}
