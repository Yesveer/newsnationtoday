"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ChevronRight, Search } from "lucide-react";
import { useLanguage } from "@/components/i18n/language-provider";
import { TopicBadge } from "@/components/topics/topic-badge";
import { fadeUp, staggerContainer, viewportOnce } from "@/lib/motion-variants";
import { childrenOf } from "@/lib/topic-tree";
import type { Topic } from "@/config/topics.config";
import type { TranslationKey } from "@/lib/i18n/dictionary";
import { cn } from "@/lib/cn";

/** Tiles for a set of topics — a category's top level, or what sits inside
 *  one topic. Each opens that topic's own page; a tile says when there is
 *  more inside it. Search appears once there are enough tiles to need it. */
export function TopicGrid({
  categorySlug,
  items,
  allTopics,
  searchKey = "topic.search",
  className,
}: {
  categorySlug: string;
  /** The tiles to show. */
  items: Topic[];
  /** The whole category's topics, to count what is inside each tile. */
  allTopics: Topic[];
  searchKey?: TranslationKey;
  className?: string;
}) {
  const { language, t } = useLanguage();
  const [query, setQuery] = useState("");
  const label = (topic: Topic) => (language === "en" ? topic.nameEn : topic.name);
  const q = query.trim().toLowerCase();
  const shown = q
    ? items.filter((topic) =>
        `${topic.name} ${topic.nameEn} ${topic.badge}`.toLowerCase().includes(q),
      )
    : items;

  if (items.length === 0) return null;

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {items.length > 8 ? (
        <div className="relative">
          <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-text-muted" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t(searchKey)}
            className="w-full rounded-full border border-border bg-surface py-2.5 pr-4 pl-10 text-sm text-text outline-none focus-visible:border-accent"
          />
        </div>
      ) : null}

      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={viewportOnce}
        variants={staggerContainer}
        className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
      >
        {shown.map((topic) => {
          const inside = childrenOf(allTopics, topic.slug).length;
          return (
            <motion.div key={topic.slug} variants={fadeUp}>
              <Link
                href={`/${categorySlug}/topic/${topic.slug}`}
                className="group flex h-full flex-col items-center gap-2 rounded-2xl border border-border bg-surface p-3 transition-all duration-300 hover:-translate-y-1 hover:border-accent/40 hover:shadow-[0_14px_30px_-14px_rgb(0_0_0/0.4)]"
              >
                <span className="transition-transform duration-300 group-hover:scale-110">
                  <TopicBadge topic={topic} />
                </span>
                <span className="text-center text-xs leading-tight font-semibold text-text">{label(topic)}</span>
                {inside > 0 ? (
                  <span className="flex items-center gap-0.5 text-[11px] text-text-muted">
                    {inside} {language === "en" ? "inside" : "अंदर"}
                    <ChevronRight className="size-3" />
                  </span>
                ) : null}
              </Link>
            </motion.div>
          );
        })}
      </motion.div>
      {shown.length === 0 ? <p className="text-sm text-text-muted">{t("topic.noMatch")}</p> : null}
    </div>
  );
}
