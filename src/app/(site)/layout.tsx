import { Masthead } from "@/components/layout/masthead";
import { HeroSection } from "@/components/home/hero-section";
import { TrendingChips } from "@/components/home/trending-chips";
import { getHeroArticles } from "@/lib/data/get-articles";
import { getCategories } from "@/lib/data/get-categories";
import { getAllTopics } from "@/lib/data/get-topics";
import { NavigationProvider } from "@/components/layout/navigation-provider";
import { getSiteSettings } from "@/lib/data/get-site-config";
import { CategorySidebar } from "@/components/layout/category-sidebar";
import { TrendingWidget } from "@/components/layout/sidebar-widgets/trending-widget";
import { VideoWidget } from "@/components/layout/sidebar-widgets/video-widget";
import { RailFooter } from "@/components/layout/sidebar-widgets/rail-footer";
import { MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { Footer } from "@/components/layout/footer";
import { TranslateBootstrap } from "@/components/i18n/translate-bootstrap";
import { SiteSettingsProvider } from "@/components/site/site-settings-provider";
import { ThemeTokens } from "@/components/site/theme-tokens";
import { cn } from "@/lib/cn";
import Script from "next/script";
import { JsonLd } from "@/components/seo/json-ld";
import { organizationLd, websiteLd } from "@/lib/seo/structured-data";
import { realEmail, realSocialLinks } from "@/lib/seo/urls";
import { resolveBrand } from "@/config/brand";
import { SiteTracker } from "@/components/analytics/site-tracker";

/** Reader-facing chrome. Everything under `(site)` gets it; `/admin` does not.
 *
 *  What renders here — the hero, the rail widgets, the dock — is whatever the
 *  newsroom switched on in the admin portal's Appearance screen. */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [settings, heroArticles, categories, topics] = await Promise.all([
    getSiteSettings(),
    getHeroArticles(),
    getCategories(),
    getAllTopics(),
  ]);

  const { hero, homepage, rail, mobileDock } = settings;
  const brand = resolveBrand(settings.brand);
  // Only a real GA4 id ("G-XXXX") is ever put into a script.
  const analyticsId = settings.seo?.analyticsId?.trim();
  const gaId = analyticsId && /^G-[A-Z0-9]{4,20}$/i.test(analyticsId) ? analyticsId : null;
  // Same rule for Tag Manager: only a real container id ("GTM-XXXX") is ever
  // written into a script, so a pasted snippet cannot inject anything.
  const tagManagerId = settings.seo?.tagManagerId?.trim().toUpperCase();
  const gtmId = tagManagerId && /^GTM-[A-Z0-9]{4,12}$/.test(tagManagerId) ? tagManagerId : null;
  const showRail = rail.trendingWidget || rail.videoWidget || rail.footerInRail;

  return (
    <SiteSettingsProvider settings={settings}>
      <NavigationProvider categories={categories} topics={topics}>
      <ThemeTokens settings={settings} />
      <div
        className={cn(
          "flex min-h-screen flex-col",
          mobileDock.enabled && "pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-0",
        )}
      >
        <Masthead />
        {hero.enabled ? <HeroSection articles={heroArticles.slice(0, hero.slideCount)} /> : null}
        <div
          className={cn(
            "mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 gap-6 px-4 py-4 sm:px-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:px-8",
            showRail && "xl:grid-cols-[260px_minmax(0,1fr)_300px]",
          )}
        >
          <CategorySidebar className="hidden lg:block" categories={categories} />
          <main className="min-w-0">
            {homepage.trendingChips ? <TrendingChips /> : null}
            {children}
          </main>
          {showRail ? (
            <aside className="hidden xl:block">
              <div className="sticky top-16 flex flex-col gap-5">
                {rail.trendingWidget ? <TrendingWidget /> : null}
                {rail.videoWidget ? <VideoWidget /> : null}
                {rail.footerInRail ? <RailFooter /> : null}
              </div>
            </aside>
          ) : null}
        </div>
        <Footer className={cn(rail.footerInRail && "xl:hidden")} />
        {mobileDock.enabled ? <MobileTabBar /> : null}
        <TranslateBootstrap />
        <SiteTracker />
      </div>
      {/* Who publishes this site and how to search it — on every public page,
          which is where Google and AI search engines look for it. */}
      <JsonLd
        data={[
          organizationLd(brand, realSocialLinks(settings.contact?.social), realEmail(settings.contact?.email)),
          websiteLd(brand),
        ]}
      />
      {gtmId ? (
        <>
          {/* Google's own snippet. The gtm.start event is what fires the
              container's "All Pages" triggers; page changes inside the site
              reach GTM through its History Change trigger. */}
          <Script id="gtm" strategy="afterInteractive">
            {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtmId}');window.gtag=window.gtag||function(){window.dataLayer.push(arguments);};`}
          </Script>
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${gtmId}`}
              height="0"
              width="0"
              style={{ display: "none", visibility: "hidden" }}
            />
          </noscript>
        </>
      ) : null}
      {gaId ? (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} strategy="afterInteractive" />
          <Script id="ga4" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${gaId}');`}
          </Script>
        </>
      ) : null}
      </NavigationProvider>
    </SiteSettingsProvider>
  );
}
