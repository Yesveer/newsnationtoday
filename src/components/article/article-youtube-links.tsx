import { IconBrandYoutube } from "@tabler/icons-react";

/** "Watch on YouTube" — one link per video of the story that is up on the
 *  newsroom's channel. The video still plays on the page; this sends readers
 *  who prefer the app (and subscribers) to the channel. */
export function ArticleYouTubeLinks({ urls }: { urls?: string[] }) {
  if (!urls?.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {urls.map((url, index) => (
        <a
          key={url}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-[13px] font-semibold text-text transition-colors hover:border-[#ff0000]/50 hover:text-[#ff0000]"
        >
          <IconBrandYoutube className="size-4 text-[#ff0000]" />
          YouTube पर देखें{urls.length > 1 ? ` (${index + 1})` : ""}
        </a>
      ))}
    </div>
  );
}
