"use client";

import { SafeImage as Image } from "@/components/ui/safe-image";
import type { Topic } from "@/config/topics.config";
import { stateMapPaths } from "@/config/state-maps";
import { topicIcons } from "@/components/topics/topic-icon";
import { cn } from "@/lib/cn";

/**
 * One flat visual language: states show their real map outline, countries show
 * their flag, and everything else shows a stroked vector icon in the topic's
 * colour. No tile backgrounds anywhere.
 */
export function TopicBadge({ topic, size = "md" }: { topic: Topic; size?: "sm" | "md" }) {
  const box = size === "md" ? "size-11" : "size-8";
  const mapPath = stateMapPaths[topic.slug];

  // A logo uploaded in the admin portal wins over everything built in.
  if (topic.iconUrl) {
    return (
      <Image
        src={topic.iconUrl}
        alt=""
        width={size === "md" ? 44 : 32}
        height={size === "md" ? 44 : 32}
        className={cn(box, "shrink-0 object-contain")}
        unoptimized
      />
    );
  }

  if (mapPath) {
    return (
      <svg viewBox="0 0 100 100" className={cn(box, "shrink-0")} role="img" aria-label={topic.nameEn}>
        <path d={mapPath} fill={topic.color} />
      </svg>
    );
  }

  const Icon = topicIcons[topic.slug];
  if (Icon) {
    return (
      <span className={cn(box, "flex shrink-0 items-center justify-center")} style={{ color: topic.color }}>
        <Icon className={size === "md" ? "size-9" : "size-6"} stroke={1.6} />
      </span>
    );
  }

  // Countries keep their flag glyph.
  if (topic.badge) {
    return (
      <span
        className={cn(
          box,
          "flex shrink-0 items-center justify-center leading-none",
          size === "md" ? "text-3xl" : "text-xl",
        )}
      >
        {topic.badge}
      </span>
    );
  }

  // No logo, map, icon or badge (a sub-topic added in a hurry): the first
  // letter in the topic's colour, so the tile is never blank.
  return (
    <span
      className={cn(box, "flex shrink-0 items-center justify-center rounded-full font-bold", size === "md" ? "text-lg" : "text-sm")}
      style={{ backgroundColor: `color-mix(in oklab, ${topic.color} 16%, transparent)`, color: topic.color }}
    >
      {Array.from(topic.nameEn || topic.name)[0]?.toUpperCase()}
    </span>
  );
}
