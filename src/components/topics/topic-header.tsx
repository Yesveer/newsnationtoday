"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useLanguage } from "@/components/i18n/language-provider";
import { TopicBadge } from "@/components/topics/topic-badge";
import type { Topic } from "@/config/topics.config";

/** The top of a topic page: where it sits (होम › राज्य › उत्तर प्रदेश ›
 *  लखनऊ, every step a link), then the topic itself. */
export function TopicHeader({
  category,
  path,
  storyCount,
}: {
  category: { slug: string; name: string; nameEn?: string };
  /** From the top level down to this topic. */
  path: Topic[];
  storyCount: number;
}) {
  const { language, t } = useLanguage();
  const label = (item: { name: string; nameEn?: string }) => (language === "en" ? item.nameEn || item.name : item.name);
  const topic = path[path.length - 1];

  return (
    <div className="flex flex-col gap-3 border-b border-border pb-4">
      <nav aria-label="breadcrumb" className="flex flex-wrap items-center gap-1 text-[13px] text-text-muted">
        <Link href="/" className="hover:text-accent">
          {language === "en" ? "Home" : "होम"}
        </Link>
        <ChevronRight className="size-3.5" />
        <Link href={`/${category.slug}`} className="hover:text-accent">
          {label(category)}
        </Link>
        {path.slice(0, -1).map((item) => (
          <span key={item.slug} className="flex items-center gap-1">
            <ChevronRight className="size-3.5" />
            <Link href={`/${category.slug}/topic/${item.slug}`} className="hover:text-accent">
              {label(item)}
            </Link>
          </span>
        ))}
      </nav>
      <div className="flex items-center gap-3">
        <TopicBadge topic={topic} />
        <div>
          <h1 className="text-2xl font-bold text-text">{label(topic)}</h1>
          <p className="text-sm text-text-muted">
            {storyCount} {t("topic.stories")}
          </p>
        </div>
      </div>
    </div>
  );
}
