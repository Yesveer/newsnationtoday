"use client";

import { SafeImage as Image } from "@/components/ui/safe-image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IconAward,
  IconBallFootball,
  IconBrandFacebook,
  IconBrandInstagram,
  IconBrandX,
  IconBrandYoutube,
  IconBriefcase,
  IconBuildingBank,
  IconChartLine,
  IconCricket,
  IconDeviceMobile,
  IconFlame,
  IconMapPin,
  IconMasksTheater,
  IconMovie,
  IconSchool,
  IconShirt,
  IconSparkles,
  IconStars,
  IconSunHigh,
  IconWorld,
  IconZoomCheck,
} from "@tabler/icons-react";
import { useState, type ComponentType } from "react";
import { IconChevronRight } from "@tabler/icons-react";
import { categoriesConfig } from "@/config/categories.config";
import { useLanguage } from "@/components/i18n/language-provider";
import { useSiteSettings } from "@/components/site/site-settings-provider";
import type { Category } from "@/types/category";
import type { Topic } from "@/config/topics.config";
import { useNavigation } from "@/components/layout/navigation-provider";
import { childrenOf, pathOf } from "@/lib/topic-tree";
import { cn } from "@/lib/cn";

type IconComponent = ComponentType<{ className?: string; stroke?: number }>;

const categoryIcons: Record<string, IconComponent> = {
  desh: IconBuildingBank,
  rajya: IconMapPin,
  videsh: IconWorld,
  rajniti: IconAward,
  cricket: IconCricket,
  khel: IconBallFootball,
  manoranjan: IconMovie,
  vyapar: IconChartLine,
  tech: IconDeviceMobile,
  tejaswini: IconSparkles,
  investigation: IconZoomCheck,
  khaas: IconStars,
  originals: IconMasksTheater,
  jobs: IconSchool,
  lifestyle: IconShirt,
  "jeevan-mantra": IconSunHigh,
  opinion: IconBriefcase,
  rashifal: IconStars,
};

/** The newsroom's own accounts, in the order they are shown.
 *
 *  Keyed to what the Settings screen saves under `contact.social`. Nothing
 *  is hard-coded: an account the newsroom has not filled in does not exist,
 *  so its icon is not drawn. The placeholders that used to live here looked
 *  exactly like configured accounts and sent readers to someone else's
 *  handle. */
const SOCIAL_CHANNELS = [
  { key: "twitter", label: "X (Twitter)", icon: IconBrandX, color: "#1DA1F2" },
  { key: "facebook", label: "Facebook", icon: IconBrandFacebook, color: "#1877F2" },
  { key: "instagram", label: "Instagram", icon: IconBrandInstagram, color: "#E4405F" },
  { key: "youtube", label: "YouTube", icon: IconBrandYoutube, color: "#FF0000" },
] as const;

function configuredSocials(social: Record<string, string> | undefined) {
  return SOCIAL_CHANNELS.map((channel) => ({
    ...channel,
    href: social?.[channel.key]?.trim() ?? "",
  })).filter((channel) => channel.href !== "");
}

/** Soft tinted tile with the category colour carried by the glyph itself. */
function IconTile({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span
      className="flex size-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110"
      style={{ backgroundColor: `color-mix(in oklab, ${color} 14%, transparent)`, color }}
    >
      {children}
    </span>
  );
}

/** A category's topics, nested as deep as the newsroom built them. Each row
 *  links to its topic page; the arrow opens the topics inside it. */
function TopicBranch({
  categorySlug,
  topics,
  parent,
  depth,
  activeTopic,
  open,
  onToggle,
}: {
  categorySlug: string;
  topics: Topic[];
  parent: string;
  depth: number;
  activeTopic: string;
  open: Set<string>;
  onToggle: (key: string) => void;
}) {
  const { language } = useLanguage();
  const items = childrenOf(topics, parent);
  if (items.length === 0) return null;

  return (
    <ul className={cn("flex flex-col gap-0.5 border-l border-border", depth === 0 ? "ml-[26px] pl-2" : "ml-3 pl-2")}>
      {items.map((topic) => {
        const key = `${categorySlug}/${topic.slug}`;
        const hasChildren = childrenOf(topics, topic.slug).length > 0;
        const isOpen = open.has(key);
        const active = topic.slug === activeTopic;
        return (
          <li key={topic.slug}>
            <div className="flex items-center">
              <Link
                href={`/${categorySlug}/topic/${topic.slug}`}
                className={cn(
                  "flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-[13.5px] transition-colors hover:bg-surface-muted",
                  active ? "bg-surface-muted font-semibold text-text" : "text-text-muted hover:text-text",
                )}
              >
                <span className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: topic.color }} />
                <span className="truncate">{language === "en" ? topic.nameEn : topic.name}</span>
              </Link>
              {hasChildren ? (
                <button
                  type="button"
                  onClick={() => onToggle(key)}
                  aria-expanded={isOpen}
                  aria-label={language === "en" ? "Show sub-topics" : "सब-टॉपिक दिखाएं"}
                  className="flex size-7 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-surface-muted hover:text-text"
                >
                  <IconChevronRight className={cn("size-3.5 transition-transform", isOpen && "rotate-90")} />
                </button>
              ) : null}
            </div>
            {hasChildren && isOpen ? (
              <TopicBranch
                categorySlug={categorySlug}
                topics={topics}
                parent={topic.slug}
                depth={depth + 1}
                activeTopic={activeTopic}
                open={open}
                onToggle={onToggle}
              />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/** The list comes from the database, so adding, renaming, recolouring or
 *  reordering a category in the admin portal changes this navigation. Only
 *  categories switched "visible" are listed; each opens into its topics. The
 *  static config is only a fallback for when the API is unreachable. */
export function CategoryLinks({
  className,
  categories: given,
}: {
  className?: string;
  categories?: Category[];
}) {
  const pathname = usePathname();
  const { language, t } = useLanguage();
  const { sidebar } = useSiteSettings();
  const navigation = useNavigation();
  const segments = pathname.split("/");
  const activeSlug = segments[1];
  // /{category}/topic/{slug}
  const activeTopic = segments[2] === "topic" ? decodeURIComponent(segments[3] ?? "") : "";

  const source = given?.length ? given : navigation.categories.length ? navigation.categories : categoriesConfig;
  const items = source
    .filter((category) => (category as Category).visible !== false)
    .slice()
    .sort((a, b) => a.order - b.order);

  // The section being read starts open, down to the topic on screen.
  const [open, setOpen] = useState<Set<string>>(() => {
    const start = new Set<string>();
    if (activeSlug) {
      start.add(activeSlug);
      for (const topic of pathOf(navigation.topics[activeSlug] ?? [], activeTopic)) {
        start.add(`${activeSlug}/${topic.slug}`);
      }
    }
    return start;
  });
  const toggle = (key: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <nav className={cn("flex flex-col gap-0.5", className)}>
      <Link
        href="/"
        className={cn(
          "group flex items-center gap-3 rounded-xl px-2.5 py-2 text-[15px] font-semibold transition-colors",
          pathname === "/" ? "bg-surface-muted text-text" : "text-text hover:bg-surface-muted",
        )}
      >
        <IconTile color="#EF4444">
          <IconFlame className="size-[19px]" stroke={1.7} />
        </IconTile>
        <span className="truncate">{t("sidebar.topNews")}</span>
      </Link>

      {items.map((category) => {
          const Icon = categoryIcons[category.slug] ?? IconFlame;
          const active = category.slug === activeSlug;
          const isNew = Boolean(category.isNew);
          const topics = navigation.topics[category.slug] ?? [];
          const isOpen = open.has(category.slug);
          return (
            <div key={category.slug} className="flex flex-col gap-0.5">
              <div className="flex items-center">
                <Link
                  href={`/${category.slug}`}
                  className={cn(
                    "group flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2.5 py-2 text-[15px] font-semibold transition-colors",
                    active && !activeTopic ? "bg-surface-muted text-text" : "text-text hover:bg-surface-muted",
                  )}
                >
                  {sidebar.showCategoryIcons ? (
                    <IconTile color={category.color ?? "#FF5C00"}>
                      {/* A logo set in the admin portal wins over the built-in icon. */}
                      {"iconUrl" in category && category.iconUrl ? (
                        <Image
                          src={category.iconUrl}
                          alt=""
                          width={19}
                          height={19}
                          className="size-[19px] object-contain"
                          unoptimized
                        />
                      ) : (
                        <Icon className="size-[19px]" stroke={1.7} />
                      )}
                    </IconTile>
                  ) : null}
                  <span className="truncate">{language === "en" ? category.nameEn : category.name}</span>
                  {isNew && sidebar.showNewBadges && (
                    <span className="ml-auto rounded bg-live px-1.5 py-0.5 text-[9px] font-bold text-live-foreground">
                      NEW
                    </span>
                  )}
                </Link>
                {topics.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => toggle(category.slug)}
                    aria-expanded={isOpen}
                    aria-label={language === "en" ? "Show topics" : "टॉपिक दिखाएं"}
                    className="flex size-8 shrink-0 items-center justify-center rounded-lg text-text-muted hover:bg-surface-muted hover:text-text"
                  >
                    <IconChevronRight className={cn("size-4 transition-transform", isOpen && "rotate-90")} />
                  </button>
                ) : null}
              </div>
              {isOpen ? (
                <TopicBranch
                  categorySlug={category.slug}
                  topics={topics}
                  parent=""
                  depth={0}
                  activeTopic={active ? activeTopic : ""}
                  open={open}
                  onToggle={toggle}
                />
              ) : null}
            </div>
          );
      })}
    </nav>
  );
}

export function CategorySidebar({
  className,
  categories,
}: {
  className?: string;
  categories?: Category[];
}) {
  const { t } = useLanguage();
  const { sidebar, contact } = useSiteSettings();
  const socialLinks = configuredSocials(contact?.social);

  return (
    <aside className={cn("sticky top-14 flex h-fit max-h-[calc(100vh-3.5rem)] flex-col gap-5 overflow-y-auto py-4", className)}>
      <CategoryLinks categories={categories} />

      <div
        className={cn(
          "border-t border-border pt-4",
          // Hidden when the newsroom switched the block off, and equally when
          // it has no accounts to point at — an empty "Follow us" heading is
          // worse than no heading.
          (!sidebar.showSocialLinks || socialLinks.length === 0) && "hidden",
        )}
      >
        <p className="px-2.5 pb-2 text-xs font-semibold tracking-wide text-text-muted uppercase">
          {t("sidebar.follow")}
        </p>
        <div className="flex items-center gap-2 px-2.5">
          {socialLinks.map(({ key, label, href, icon: Icon, color }) => (
            <a
              key={key}
              href={href}
              target="_blank"
              rel="noreferrer"
              aria-label={label}
              className="flex size-9 items-center justify-center rounded-full transition-transform duration-300 hover:scale-110"
              style={{ backgroundColor: `color-mix(in oklab, ${color} 18%, transparent)`, color }}
            >
              <Icon className="size-4" />
            </a>
          ))}
        </div>
      </div>
    </aside>
  );
}
