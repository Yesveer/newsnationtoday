import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Hind, Inter } from "next/font/google";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { LanguageProvider } from "@/components/i18n/language-provider";
import { Toaster } from "@/components/ui/sonner";
import { siteConfig } from "@/config/site";
import { translateBootstrapScript } from "@/lib/i18n/google-translate";
import { getSiteSettings } from "@/lib/data/get-site-config";
import { BrandProvider } from "@/components/brand/brand-provider";
import { DEFAULT_APPLE_ICON_URL, DEFAULT_FAVICON_URL, resolveBrand } from "@/config/brand";
import "./globals.css";

const hind = Hind({
  subsets: ["devanagari", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-hind",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

/** The tab title and share cards follow the name set in Appearance → Brand,
 *  so renaming the site is an admin change, not a deploy. */
export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const brand = resolveBrand(settings.brand);
  const description = settings.seo?.metaDescription?.trim() || siteConfig.description;
  // An uploaded favicon serves every size; the built-in one has its own
  // 180px Apple variant.
  const customIcon = brand.faviconUrl !== DEFAULT_FAVICON_URL;
  const indexing = settings.seo?.indexing ?? true;

  return {
    metadataBase: new URL(siteConfig.url),
    title: { default: brand.name, template: `%s | ${brand.name}` },
    description,
    // Set here rather than as app/icon.png, because a file-based icon would
    // override this and the tab could never follow an uploaded one.
    icons: {
      icon: brand.faviconUrl,
      apple: customIcon ? brand.faviconUrl : DEFAULT_APPLE_ICON_URL,
    },
    // No `url` here: a page that sets no openGraph of its own would inherit
    // it and claim to be the homepage. Pages set theirs via pageMetadata().
    openGraph: {
      title: brand.name,
      description,
      siteName: brand.name,
      locale: siteConfig.locale,
      type: "website",
    },
    // "Allow search engines" in Settings → SEO. When on, also let Google use
    // big image previews — required for the large cards in Top Stories and
    // Discover — and full-length snippets.
    robots: indexing
      ? {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
            "max-video-preview": -1,
          },
        }
      : { index: false, follow: false },
    verification: {
      google: settings.seo?.googleVerification?.trim() || undefined,
      other: settings.seo?.bingVerification?.trim()
        ? { "msvalidate.01": settings.seo.bingVerification.trim() }
        : undefined,
    },
    alternates: {
      types: { "application/rss+xml": [{ url: "/rss.xml", title: brand.name }] },
    },
  };
}

// `viewportFit: cover` is what makes env(safe-area-inset-bottom) non-zero on
// notched iPhones, so the tab bar clears the home indicator.
export const viewport: Viewport = {
  viewportFit: "cover",
};

/** Only the shared shell lives here: fonts, theme, language, toasts. The
 *  reader-facing chrome (masthead, hero, rails) is in `(site)/layout.tsx`
 *  and the newsroom chrome in `admin/layout.tsx`, so the two never mix. */
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSiteSettings();
  const { languages } = settings;
  const brand = resolveBrand(settings.brand);

  return (
    <html lang="hi" suppressHydrationWarning className={`${hind.variable} ${inter.variable}`}>
      <body className="antialiased">
        {/* Runs before hydration: puts the reader's stored language on Google's
            cookie so a page arrives already translated instead of flipping.
            Next hoists a beforeInteractive script into the document head. */}
        <Script id="translate-bootstrap" strategy="beforeInteractive">
          {translateBootstrapScript(
            languages.default,
            languages.items.filter((item) => item.enabled !== false).map((item) => item.code),
          )}
        </Script>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <LanguageProvider
            options={languages.items}
            defaultLanguage={languages.default}
            sourceLanguage={languages.source}
          >
            <BrandProvider brand={brand}>
              {children}
              <Toaster position="top-right" richColors />
            </BrandProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
