import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Category } from "@/types/category";
import type { Topic } from "@/config/topics.config";
import { pathOf } from "@/lib/topic-tree";

/** Where the story is filed: its own section and topic trail, then every
 *  other section it was placed in — each step a link to that page. */
export function ArticleFiling({
  filings,
  categories,
  topics,
}: {
  filings: { categorySlug: string; topic?: string }[];
  categories: Category[];
  topics: Record<string, Topic[]>;
}) {
  const rows = filings
    .map((filing) => {
      const category = categories.find((item) => item.slug === filing.categorySlug);
      if (!category) return null;
      return { category, path: pathOf(topics[category.slug] ?? [], filing.topic) };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);

  if (rows.length === 0 || (rows.length === 1 && rows[0].path.length === 0)) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {rows.map(({ category, path }) => (
        <span
          key={category.slug}
          className="flex flex-wrap items-center gap-1 rounded-full border border-border bg-surface px-3 py-1 text-[12.5px]"
        >
          <Link href={`/${category.slug}`} className="font-semibold hover:text-accent" style={{ color: category.color }}>
            {category.name}
          </Link>
          {path.map((topic) => (
            <span key={topic.slug} className="flex items-center gap-1">
              <ChevronRight className="size-3 text-text-muted" />
              <Link href={`/${category.slug}/topic/${topic.slug}`} className="text-text hover:text-accent">
                {topic.name}
              </Link>
            </span>
          ))}
        </span>
      ))}
    </div>
  );
}
