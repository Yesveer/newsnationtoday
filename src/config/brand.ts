import { siteConfig } from "@/config/site";

/** Name, logo and favicon as the whole product shows them. The live values come
 *  from Appearance → Brand; these are only what renders when nothing is saved
 *  or the API cannot be reached. */
export interface Brand {
  name: string;
  tagline: string;
  logoUrl: string;
  /** Square icon for the browser tab and home-screen shortcut. */
  faviconUrl: string;
}

export const DEFAULT_LOGO_URL = "/logo-nnt.png";
export const DEFAULT_FAVICON_URL = "/icon-default.png";
export const DEFAULT_APPLE_ICON_URL = "/apple-icon-default.png";

export const DEFAULT_BRAND: Brand = {
  name: siteConfig.name,
  tagline: siteConfig.tagline,
  logoUrl: DEFAULT_LOGO_URL,
  faviconUrl: DEFAULT_FAVICON_URL,
};

/** Fills the gaps in a saved brand block — an empty field means "use the default",
 *  never "show nothing". */
export function resolveBrand(saved?: {
  siteName?: string;
  tagline?: string;
  logoUrl?: string;
  faviconUrl?: string;
}): Brand {
  return {
    name: saved?.siteName?.trim() || DEFAULT_BRAND.name,
    tagline: saved?.tagline?.trim() || DEFAULT_BRAND.tagline,
    logoUrl: saved?.logoUrl?.trim() || DEFAULT_BRAND.logoUrl,
    faviconUrl: saved?.faviconUrl?.trim() || DEFAULT_BRAND.faviconUrl,
  };
}
