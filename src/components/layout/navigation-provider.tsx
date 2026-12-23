"use client";

import { createContext, useContext } from "react";
import type { Category } from "@/types/category";
import type { Topic } from "@/config/topics.config";

/** The site's sections and their topic trees, loaded once in the layout and
 *  shared by the desktop left panel and the mobile drawer. */
const NavigationContext = createContext<{ categories: Category[]; topics: Record<string, Topic[]> }>({
  categories: [],
  topics: {},
});

export function NavigationProvider({
  categories,
  topics,
  children,
}: {
  categories: Category[];
  topics: Record<string, Topic[]>;
  children: React.ReactNode;
}) {
  return <NavigationContext.Provider value={{ categories, topics }}>{children}</NavigationContext.Provider>;
}

export function useNavigation() {
  return useContext(NavigationContext);
}
