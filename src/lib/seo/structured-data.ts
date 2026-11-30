import type { ArticleWithRelations } from "@/types/article";
import type { Brand } from "@/config/brand";
import { siteConfig } from "@/config/site";
import { SITE_URL, absoluteUrl, articlePath, authorPath } from "@/lib/seo/urls";

/** schema.org builders. Google reads these to decide who publishes a story,
 *  who wrote it and when — the backbone of Top Stories and of how AI search
 *  engines cite a source. */

const ORG_ID = `${SITE_URL}/#organization`;
const SITE_ID = `${SITE_URL}/#website`;

export function organizationLd(brand: Brand, sameAs: string[], email?: string) {
  return {
    "@context": "https://schema.org",
    "@type": "NewsMediaOrganization",
    "@id": ORG_ID,
    name: brand.name,
    url: SITE_URL,
    logo: {
      "@type": "ImageObject",
      url: absoluteUrl(brand.logoUrl),
    },
    ...(email ? { email } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    publishingPrinciples: `${SITE_URL}/about`,
    diversityPolicy: `${SITE_URL}/about`,
    ethicsPolicy: `${SITE_URL}/about`,
    actionableFeedbackPolicy: `${SITE_URL}/contact`,
    correctionsPolicy: `${SITE_URL}/contact`,
  };
}

/** The site itself, with the search box Google can show under the result. */
export function websiteLd(brand: Brand) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": SITE_ID,
    name: brand.name,
    url: SITE_URL,
    inLanguage: siteConfig.locale,
    publisher: { "@id": ORG_ID },
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/search?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

export function breadcrumbLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function newsArticleLd(article: ArticleWithRelations, brand: Brand) {
  const url = absoluteUrl(articlePath(article.category.slug, article.slug));
  const authorUrl = authorPath(article.authorId);
  const description = article.seo.metaDescription || article.excerpt;
  const image = article.seo.ogImageUrl || article.coverImageUrl;

  return {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    "@id": `${url}#article`,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
    headline: article.title.slice(0, 110),
    ...(description ? { description } : {}),
    ...(image ? { image: [absoluteUrl(image)] } : {}),
    datePublished: article.publishedAt,
    dateModified: article.updatedAt || article.publishedAt,
    inLanguage: siteConfig.locale,
    isAccessibleForFree: true,
    author: [
      {
        "@type": "Person",
        name: article.author.name,
        ...(authorUrl ? { url: absoluteUrl(authorUrl) } : {}),
      },
    ],
    publisher: {
      "@type": "NewsMediaOrganization",
      "@id": ORG_ID,
      name: brand.name,
      logo: { "@type": "ImageObject", url: absoluteUrl(brand.logoUrl) },
    },
    articleSection: article.category.name,
    ...(article.tags?.length ? { keywords: article.tags.join(", ") } : {}),
    ...(article.coverVideoUrl
      ? {
          video: {
            "@type": "VideoObject",
            name: article.title,
            description: description || article.title,
            thumbnailUrl: image ? [absoluteUrl(image)] : undefined,
            uploadDate: article.publishedAt,
            contentUrl: article.coverVideoUrl,
          },
        }
      : {}),
  };
}
