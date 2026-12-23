import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCategoryBySlug } from "@/lib/data/get-categories";
import { getArticlesByCategory } from "@/lib/data/get-articles";
import { NewsFeed } from "@/components/home/news-feed";
import { TopicGrid } from "@/components/topics/topic-grid";
import { childrenOf } from "@/lib/topic-tree";
import { CategoryHeading } from "@/components/topics/category-heading";
import { categoryTopics } from "@/config/topics.config";
import { getTopicsForCategory } from "@/lib/data/get-topics";
import type { TranslationKey } from "@/lib/i18n/dictionary";
import { getBrand } from "@/lib/data/get-site-config";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbLd } from "@/lib/seo/structured-data";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category: categorySlug } = await params;
  const category = await getCategoryBySlug(categorySlug);
  if (!category) return {};

  return pageMetadata({
    path: `/${category.slug}`,
    title: `${category.name} समाचार`,
    description: `${category.name} की ताज़ा खबरें, ब्रेकिंग न्यूज़ और अपडेट — ${(await getBrand()).name} पर।`,
  });
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category: categorySlug } = await params;
  const category = await getCategoryBySlug(categorySlug);
  if (!category) notFound();

  const articles = await getArticlesByCategory(categorySlug);
  // The tiles come from the database; the static config only still supplies
  // the search placeholder wording for the special hubs.
  const topics = await getTopicsForCategory(categorySlug);
  const searchKey = (categoryTopics[categorySlug]?.searchKey ?? "topic.search") as TranslationKey;

  return (
    <div className="flex flex-col gap-5">
      <CategoryHeading name={category.name} nameEn={category.nameEn ?? category.name} />
      <JsonLd
        data={breadcrumbLd([
          { name: "होम", path: "/" },
          { name: category.name, path: `/${category.slug}` },
        ])}
      />

      {/* The category's top-level topics; each opens its own page, where
          anything inside it is listed in turn. */}
      <TopicGrid
        categorySlug={category.slug}
        items={childrenOf(topics, "")}
        allTopics={topics}
        searchKey={searchKey}
      />

      {articles.length === 0 ? (
        <p className="text-text-muted">इस श्रेणी में फ़िलहाल कोई खबर उपलब्ध नहीं है।</p>
      ) : (
        <NewsFeed articles={articles} />
      )}
    </div>
  );
}
