import type { MetadataRoute } from "next";
import { getSiteSettings } from "@/lib/data/get-site-config";
import { SITE_URL } from "@/lib/seo/urls";

/** What crawlers may read.
 *
 *  Search and AI crawlers are named explicitly and welcomed: being read by
 *  them is how the site shows up in Google, Bing, ChatGPT, Perplexity,
 *  Claude and Gemini answers. The newsroom portal, sign-in, internal API and
 *  search-result pages are kept out. "Allow search engines" in Settings → SEO
 *  turns the whole site off for everyone. */
export const revalidate = 300;

const PRIVATE = ["/admin", "/api/", "/login", "/invite", "/search"];

const WELCOME = [
  "Googlebot",
  "Googlebot-News",
  "Googlebot-Image",
  "Google-Extended",
  "Bingbot",
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Applebot",
  "Applebot-Extended",
  "DuckDuckBot",
  "YandexBot",
];

export default async function robots(): Promise<MetadataRoute.Robots> {
  const settings = await getSiteSettings();
  if (settings.seo?.indexing === false) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  return {
    rules: [
      { userAgent: WELCOME, allow: "/", disallow: PRIVATE },
      { userAgent: "*", allow: "/", disallow: PRIVATE },
    ],
    sitemap: [`${SITE_URL}/sitemap.xml`, `${SITE_URL}/news-sitemap.xml`],
    host: SITE_URL,
  };
}
