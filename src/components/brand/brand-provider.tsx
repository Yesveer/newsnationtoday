"use client";

import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_BRAND, type Brand } from "@/config/brand";

/** The newsroom's name and logo, for every client component in the product —
 *  the public site, the admin portal, sign-in and invite pages alike.
 *
 *  Provided once from the root layout with what Appearance → Brand saved, so
 *  renaming the site or uploading a logo changes it everywhere at once. Nothing
 *  should read `siteConfig.name` or `/logo-nnt.png` directly any more. */
const BrandContext = createContext<Brand>(DEFAULT_BRAND);

export function BrandProvider({ brand, children }: { brand: Brand; children: ReactNode }) {
  return <BrandContext value={brand}>{children}</BrandContext>;
}

export function useBrand(): Brand {
  return useContext(BrandContext);
}
