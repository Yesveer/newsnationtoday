import Link from "next/link";
import { SafeImage as Image } from "@/components/ui/safe-image";
import { authorPath } from "@/lib/seo/urls";
import type { Author } from "@/types/author";

/** Compact inline byline. The name links to the journalist's page — that link
 *  (with rel="author") is how Google connects a story to the person behind it. */
export function AuthorByline({ author }: { author: Author }) {
  const href = authorPath(author.id);
  const name = <span className="font-medium text-text">{author.name}</span>;

  return (
    <div className="flex items-center gap-1.5 text-sm text-text-muted">
      {author.avatarUrl && (
        <Image src={author.avatarUrl} alt={author.name} width={20} height={20} className="size-5 rounded-full object-cover" />
      )}
      {href ? (
        <Link href={href} rel="author" className="hover:text-accent hover:underline">
          {name}
        </Link>
      ) : (
        name
      )}
    </div>
  );
}
