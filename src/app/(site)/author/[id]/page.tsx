import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fetchArticles, fetchAuthor } from "@/lib/api/public";
import { getBrand } from "@/lib/data/get-site-config";
import { NewsFeed } from "@/components/home/news-feed";
import { SafeImage as Image } from "@/components/ui/safe-image";
import { JsonLd } from "@/components/seo/json-ld";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { SITE_URL, absoluteUrl } from "@/lib/seo/urls";
import { breadcrumbLd } from "@/lib/seo/structured-data";

/** A journalist's page: who they are and everything they have filed.
 *
 *  Google's guidance for news is to show readers — and its crawler — who
 *  wrote each story. The byline on every story links here, and the story's
 *  structured data points its author at this URL. */

const ROLE_LABEL: Record<string, string> = {
  reporter: "संवाददाता",
  admin: "संपादक",
  administrator: "संपादक",
};

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const author = await fetchAuthor(id);
  if (!author) return {};
  const brand = await getBrand();
  return pageMetadata({
    path: `/author/${author.id}`,
    title: `${author.name} — ${ROLE_LABEL[author.role] ?? "पत्रकार"}`,
    description: `${author.name}${author.desk ? ` (${author.desk})` : ""} की ${brand.name} पर लिखी सभी खबरें।`,
  });
}

export default async function AuthorPage({ params }: Params) {
  const { id } = await params;
  const [author, articles, brand] = await Promise.all([
    fetchAuthor(id),
    fetchArticles({ author: id, limit: 50 }),
    getBrand(),
  ]);
  if (!author) notFound();

  const role = ROLE_LABEL[author.role] ?? "पत्रकार";
  const url = absoluteUrl(`/author/${author.id}`);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-center gap-4 border-b border-border pb-4">
        {author.avatarUrl ? (
          <Image
            src={author.avatarUrl}
            alt={author.name}
            width={72}
            height={72}
            className="size-18 shrink-0 rounded-full object-cover"
          />
        ) : null}
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl font-bold text-text">{author.name}</h1>
          <p className="text-sm text-text-muted">
            {role}
            {author.desk ? ` · ${author.desk}` : ""}
            {author.area ? ` · ${author.area}` : ""}
            {` · ${brand.name}`}
          </p>
        </div>
      </header>

      {articles.length === 0 ? (
        <p className="text-text-muted">अभी कोई खबर प्रकाशित नहीं हुई है।</p>
      ) : (
        <NewsFeed articles={articles} />
      )}

      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "ProfilePage",
            url,
            mainEntity: {
              "@type": "Person",
              "@id": `${url}#person`,
              name: author.name,
              url,
              jobTitle: role,
              ...(author.avatarUrl ? { image: absoluteUrl(author.avatarUrl) } : {}),
              worksFor: { "@id": `${SITE_URL}/#organization` },
            },
          },
          breadcrumbLd([
            { name: "होम", path: "/" },
            { name: author.name, path: `/author/${author.id}` },
          ]),
        ]}
      />
    </div>
  );
}
