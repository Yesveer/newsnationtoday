import { CoverViewer } from "@/components/article/cover-viewer";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ShareButton } from "@/components/share/share-button";
import { AuthorByline } from "@/components/article/author-byline";
import { TimeAgo } from "@/components/article/time-ago";
import { cn } from "@/lib/cn";
import type { ArticleWithRelations } from "@/types/article";

function getKicker(article: ArticleWithRelations): { text: string; colorClass: string } | null {
  if (article.isBreaking) return { text: "ब्रेकिंग", colorClass: "text-kicker-red" };
  if (article.isFeatured) return { text: "खास खबर", colorClass: "text-kicker-orange" };
  return null;
}

export function ArticleHeader({ article }: { article: ArticleWithRelations }) {
  const kicker = getKicker(article);

  return (
    <header className="flex flex-col gap-3">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs text-text-muted">
        <Link href="/" className="hover:text-accent">
          होम
        </Link>
        <ChevronRight className="size-3" />
        <Link href={`/${article.category.slug}`} className="hover:text-accent">
          {article.category.name}
        </Link>
      </nav>

      <h1 className="text-[26px] leading-tight font-bold text-text sm:text-4xl">
        {kicker && <span className={cn("mr-2", kicker.colorClass)}>{kicker.text}:</span>}
        {article.title}
      </h1>

      {article.excerpt ? (
        // Sits between the headline (26px/36px) and the story (17px): bigger and
        // heavier than the body so it reads as the sub-headline, not a caption.
        <p className="font-display text-[19px] leading-snug font-medium text-text/80 sm:text-[22px]">
          {article.excerpt}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <AuthorByline author={article.author} />
          <span className="text-sm text-text-muted">
            · <TimeAgo iso={article.publishedAt} />
          </span>
        </div>
        <ShareButton
          title={article.title}
          path={`/${article.category.slug}/${article.slug}`}
        />
      </div>

      {/* A story leads with one thing. When that is a clip it has to be
          playable here — a video cover used to fall through to the <Image>
          below and the reader got a still, or nothing at all. */}
      {article.coverVideoUrl ? (
        <div className="overflow-hidden rounded-lg bg-black">
          <video
            src={article.coverVideoUrl}
            poster={article.reel?.posterUrl || article.coverImageUrl || undefined}
            controls
            playsInline
            preload="metadata"
            className="max-h-[70svh] w-full bg-black object-contain"
          >
            {/* Shown only if the browser cannot play the file at all. */}
            <a href={article.coverVideoUrl}>वीडियो डाउनलोड कीजिए</a>
          </video>
        </div>
      ) : article.coverImageUrl ? (
        <CoverViewer src={article.coverImageUrl} alt={article.coverImageAlt} />
      ) : null}
    </header>
  );
}
