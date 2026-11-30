/** Renders schema.org structured data.
 *
 *  `<` is escaped so a headline containing "</script>" cannot end the tag
 *  early — this is reporter-written text going into raw HTML. */
export function JsonLd({ data }: { data: object | object[] }) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
