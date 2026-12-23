import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCategoryBySlug } from "@/lib/data/get-categories";
import { getTopicsForCategory } from "@/lib/data/get-topics";
import { fetchArticles } from "@/lib/api/public";
import { NewsFeed } from "@/components/home/news-feed";
import { TopicGrid } from "@/components/topics/topic-grid";
import { TopicHeader } from "@/components/topics/topic-header";
import { childrenOf, pathOf } from "@/lib/topic-tree";
import { getBrand } from "@/lib/data/get-site-config";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbLd } from "@/lib/seo/structured-data";

/** One topic's page, at any depth: राज्य › उत्तर प्रदेश › लखनऊ. It lists the
 *  topics inside it, then its stories — including every story filed under a
 *  topic below it, and stories placed here from another category. */

async function load(categorySlug: string, topicSlug: string) {
  const category = await getCategoryBySlug(categorySlug);
  if (!category) return null;
  const topics = await getTopicsForCategory(categorySlug);
  const slug = decodeURIComponent(topicSlug);
  const path = pathOf(topics, slug);
  if (path.length === 0 || path[path.length - 1].slug !== slug) return null;
  return { category, topics, path, topic: path[path.length - 1] };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; topic: string }>;
}): Promise<Metadata> {
  const { category, topic } = await params;
  const found = await load(category, topic);
  if (!found) return {};
  const trail = [...found.path].reverse().map((item) => item.name).join(", ");
  return pageMetadata({
    path: `/${found.category.slug}/topic/${found.topic.slug}`,
    title: `${found.topic.name} समाचार — ${found.category.name}`,
    description: `${trail} (${found.category.name}) की ताज़ा खबरें और अपडेट — ${(await getBrand()).name} पर।`,
  });
}

export default async function TopicPage({
  params,
}: {
  params: Promise<{ category: string; topic: string }>;
}) {
  const { category: categorySlug, topic: topicSlug } = await params;
  const found = await load(categorySlug, topicSlug);
  if (!found) notFound();
  const { category, topics, path, topic } = found;

  const articles = await fetchArticles({ category: category.slug, topic: topic.slug, limit: 50 });
  const inside = childrenOf(topics, topic.slug);

  return (
    <div className="flex flex-col gap-5">
      <TopicHeader category={category} path={path} storyCount={articles.length} />
      <JsonLd
        data={breadcrumbLd([
          { name: "होम", path: "/" },
          { name: category.name, path: `/${category.slug}` },
          ...path.map((item) => ({ name: item.name, path: `/${category.slug}/topic/${item.slug}` })),
        ])}
      />

      <TopicGrid categorySlug={category.slug} items={inside} allTopics={topics} />

      {articles.length > 0 ? (
        <NewsFeed articles={articles} />
      ) : (
        <p className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-text-muted">
          इस टॉपिक में फ़िलहाल कोई खबर नहीं है।
        </p>
      )}
    </div>
  );
}
