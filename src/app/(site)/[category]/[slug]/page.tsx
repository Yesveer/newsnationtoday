import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getArticleByCategoryAndSlug, getRelatedArticles } from "@/lib/data/get-articles";
import { getBrand } from "@/lib/data/get-site-config";
import { ArticleHeader } from "@/components/article/article-header";
import { ArticleBody } from "@/components/article/article-body";
import { ArticleCredits } from "@/components/article/article-credits";
import { ArticleSocialLinks } from "@/components/article/article-social-links";
import { RelatedArticles } from "@/components/article/related-articles";
import { ViewTracker } from "@/components/article/view-tracker";
import { ArticleFiling } from "@/components/article/article-filing";
import { ArticleYouTubeLinks } from "@/components/article/article-youtube-links";
import { getCategories } from "@/lib/data/get-categories";
import { getAllTopics } from "@/lib/data/get-topics";
import { pathOf } from "@/lib/topic-tree";
import { JsonLd } from "@/components/seo/json-ld";
import { readingMinutes } from "@/lib/sanitize-story";
import { absoluteUrl, articlePath, authorPath } from "@/lib/seo/urls";
import { breadcrumbLd, newsArticleLd } from "@/lib/seo/structured-data";

// No generateStaticParams: stories now come from the newsroom database, so a
// story published a minute ago has to render on demand rather than wait for a
// build. The API reads behind it are cached and dropped on publish, so the
// page is still fast (see src/lib/api/cache-tags.ts).

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}): Promise<Metadata> {
  const { category, slug } = await params;
  const article = await getArticleByCategoryAndSlug(category, slug);
  if (!article) return {};

  // `||`, not `??`: an editor who clears the SEO box saves "", and an empty
  // <title> is worse than the headline.
  const title = article.seo.metaTitle?.trim() || article.title;
  const description = article.seo.metaDescription?.trim() || article.excerpt || undefined;
  const image = article.seo.ogImageUrl || article.coverImageUrl;
  // Built from the story, not the request, so an odd spelling of the URL
  // still points Google at the one true address.
  const url = absoluteUrl(articlePath(article.category.slug, article.slug));
  const author = authorPath(article.authorId);

  return {
    title,
    description,
    alternates: {
      canonical: url,
      types: { "application/rss+xml": [{ url: "/rss.xml", title: article.category.name }] },
    },
    keywords: article.tags?.length ? article.tags : undefined,
    authors: [{ name: article.author.name, url: author ? absoluteUrl(author) : undefined }],
    openGraph: {
      type: "article",
      title,
      description,
      url,
      images: image ? [{ url: absoluteUrl(image), alt: article.coverImageAlt || article.title }] : undefined,
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
      section: article.category.name,
      tags: article.tags,
      authors: [article.author.name],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: image ? [absoluteUrl(image)] : undefined,
    },
  };
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}) {
  const { category, slug } = await params;
  const article = await getArticleByCategoryAndSlug(category, slug);
  if (!article) notFound();

  const [related, brand, categories, topics] = await Promise.all([
    getRelatedArticles(article, 3),
    getBrand(),
    getCategories(),
    getAllTopics(),
  ]);
  const filings = [{ categorySlug: article.category.slug, topic: article.topic }, ...(article.placements ?? [])];
  const topicTrail = pathOf(topics[article.category.slug] ?? [], article.topic);
  const minutes = article.readingTimeMinutes ?? readingMinutes(article.bodyHtml);

  // Search engines and aggregators read the byline chain from here, not from
  // the visible markup — so it stays in step with what the page shows.
  return (
    <div className="flex flex-col gap-6">
      <ArticleHeader article={article} />
      <ArticleCredits
        article={{ ...article, readingTimeMinutes: minutes }}
        views={<ViewTracker articleId={article.id} initialViews={article.views} />}
      />
      <ArticleFiling filings={filings} categories={categories} topics={topics} />
      <ArticleBody bodyHtml={article.bodyHtml} />
      <ArticleYouTubeLinks urls={article.youtubeUrls} />
      <ArticleSocialLinks links={article.socialLinks} />
      <RelatedArticles articles={related} />
      <JsonLd
        data={[
          newsArticleLd(article, brand),
          breadcrumbLd([
            { name: "होम", path: "/" },
            { name: article.category.name, path: `/${article.category.slug}` },
            ...topicTrail.map((topic) => ({
              name: topic.name,
              path: `/${article.category.slug}/topic/${topic.slug}`,
            })),
            { name: article.title, path: articlePath(article.category.slug, article.slug) },
          ]),
        ]}
      />
    </div>
  );
}
