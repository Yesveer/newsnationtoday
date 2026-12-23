"use client";

import { IconPlus, IconX } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAdminLang } from "@/components/admin/use-admin-lang";
import * as api from "@/lib/api/admin";
import { childrenOf, pathOf } from "@/lib/topic-tree";

const NONE = "__none__";

/** Picks a topic at any depth: one dropdown per level, each appearing once
 *  the level above has a topic with sub-topics — राज्य › उत्तर प्रदेश › लखनऊ.
 *  The value is the deepest topic chosen ("" = the category as a whole). */
export function TopicCascade({
  topics,
  value,
  onChange,
  disabled,
}: {
  /** The category's topics. */
  topics: api.AdminTopic[];
  value: string;
  onChange: (slug: string) => void;
  disabled?: boolean;
}) {
  const { t, language } = useAdminLang();
  const label = (topic: api.AdminTopic) => (language === "en" ? topic.nameEn || topic.name : topic.name);
  const path = pathOf(topics, value);

  // Level 0 always shows; each chosen topic with children adds the next level.
  const levels: { parent: string; selected: string }[] = [{ parent: "", selected: path[0]?.slug ?? "" }];
  path.forEach((topic, index) => {
    if (childrenOf(topics, topic.slug).length > 0) {
      levels.push({ parent: topic.slug, selected: path[index + 1]?.slug ?? "" });
    }
  });

  if (topics.length === 0) {
    return <p className="text-[12px] text-text-muted">{t("इस कैटेगरी में कोई टॉपिक नहीं है।", "This category has no topics.")}</p>;
  }

  return (
    <div className="flex flex-col gap-1.5">
      {levels.map((level, index) => {
        const options = childrenOf(topics, level.parent);
        return (
          <div key={`${level.parent}-${index}`} className="flex items-center gap-1.5" style={{ paddingLeft: index * 14 }}>
            {index > 0 ? <span className="text-text-muted">↳</span> : null}
            <Select
              value={level.selected || NONE}
              disabled={disabled}
              onValueChange={(next) => onChange(next === NONE ? level.parent : next)}
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                <SelectItem value={NONE}>
                  {index === 0 ? t("कोई टॉपिक नहीं", "No topic") : t("— यहीं तक —", "— Stop here —")}
                </SelectItem>
                {options.map((topic) => (
                  <SelectItem key={topic.slug} value={topic.slug}>
                    {label(topic)}
                    {childrenOf(topics, topic.slug).length ? " ›" : ""}
                    {topic.visible ? "" : ` (${t("छुपा", "hidden")})`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        );
      })}
    </div>
  );
}

/** "Also in" — more categories the story appears in, each with its own
 *  topic. The story's URL stays on its main category. */
export function PlacementsField({
  value,
  onChange,
  categories,
  topics,
  mainCategory,
  disabled,
}: {
  value: api.Placement[];
  onChange: (next: api.Placement[]) => void;
  categories: api.AdminCategory[];
  /** Every topic, all categories. */
  topics: api.AdminTopic[];
  mainCategory: string;
  disabled?: boolean;
}) {
  const { t, language } = useAdminLang();
  const label = (category: api.AdminCategory) =>
    language === "en" ? category.nameEn || category.name : category.name;
  const taken = new Set([mainCategory, ...value.map((placement) => placement.categorySlug)]);
  const update = (index: number, next: api.Placement) => onChange(value.map((item, i) => (i === index ? next : item)));

  return (
    <div className="flex flex-col gap-2">
      {value.map((placement, index) => {
        const options = categories.filter(
          (category) => category.slug === placement.categorySlug || !taken.has(category.slug),
        );
        return (
          <div key={index} className="flex flex-col gap-1.5 rounded-lg border border-border p-2.5">
            <div className="flex items-center gap-1.5">
              <Select
                value={placement.categorySlug || NONE}
                disabled={disabled}
                onValueChange={(next) => update(index, { categorySlug: next === NONE ? "" : next, topic: "" })}
              >
                <SelectTrigger className="h-9 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  <SelectItem value={NONE}>{t("कैटेगरी चुनें", "Pick a category")}</SelectItem>
                  {options.map((category) => (
                    <SelectItem key={category.slug} value={category.slug}>
                      <span className="size-2 rounded-full" style={{ backgroundColor: category.color }} />
                      {label(category)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={disabled}
                aria-label={t("हटाएं", "Remove")}
                onClick={() => onChange(value.filter((_, i) => i !== index))}
              >
                <IconX className="size-4" />
              </Button>
            </div>
            {placement.categorySlug ? (
              <TopicCascade
                topics={topics.filter((topic) => topic.categorySlug === placement.categorySlug)}
                value={placement.topic ?? ""}
                onChange={(topic) => update(index, { ...placement, topic })}
                disabled={disabled}
              />
            ) : null}
          </div>
        );
      })}
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled || taken.size >= categories.length}
        onClick={() => onChange([...value, { categorySlug: "", topic: "" }])}
      >
        <IconPlus className="size-4" /> {t("एक और कैटेगरी जोड़ें", "Add another category")}
      </Button>
    </div>
  );
}
