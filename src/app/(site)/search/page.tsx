import type { Metadata } from "next";
import { getAllArticles } from "@/lib/data/get-articles";
import { SearchClient } from "@/components/search/search-client";

// Search results are endless thin variations of the same stories; Google wants
// them out of its index, but the links on them still worth following.
export const metadata: Metadata = {
  title: "खोजें",
  robots: { index: false, follow: true },
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const [articles, { q }] = await Promise.all([getAllArticles(), searchParams]);
  const query = (Array.isArray(q) ? q[0] : q)?.slice(0, 200) ?? "";

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <SearchClient articles={articles} initialQuery={query} />
    </div>
  );
}
