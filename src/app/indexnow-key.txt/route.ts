import { fetchIndexNowKey } from "@/lib/api/public";

/** IndexNow fetches this to confirm that pings for our URLs really come from
 *  us. The key itself lives with the API, which does the pinging. */
// Short on purpose: an image built where the API is unreachable (Docker, CI)
// prerenders a 404 here, and a long window would keep serving it.
export const revalidate = 60;

export async function GET() {
  const key = await fetchIndexNowKey();
  if (!key) return new Response("Not found", { status: 404 });
  return new Response(key, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
