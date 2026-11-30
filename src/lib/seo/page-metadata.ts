import type { Metadata } from "next";
import { siteConfig } from "@/config/site";
import { getBrand } from "@/lib/data/get-site-config";
import { absoluteUrl } from "@/lib/seo/urls";

/** Canonical URL plus a matching Open Graph block for a page.
 *
 *  Every indexable page needs its own: a child page that sets no openGraph
 *  inherits the root layout's, and before this every category page told
 *  Google and WhatsApp it *was* the homepage. */
export async function pageMetadata({
  path,
  title,
  description,
  noindex = false,
}: {
  path: string;
  /** Page title without the site name — the layout template appends it. */
  title?: string;
  description?: string;
  noindex?: boolean;
}): Promise<Metadata> {
  const brand = await getBrand();
  const url = absoluteUrl(path);
  const fullTitle = title ? `${title} | ${brand.name}` : brand.name;

  return {
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    // A page's alternates replace the root layout's, so the feed link that
    // lets readers and aggregators discover the RSS is repeated here.
    alternates: {
      canonical: url,
      types: { "application/rss+xml": [{ url: "/rss.xml", title: brand.name }] },
    },
    openGraph: {
      type: "website",
      url,
      title: fullTitle,
      description,
      siteName: brand.name,
      locale: siteConfig.locale,
    },
    twitter: { card: "summary", title: fullTitle, description },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}
