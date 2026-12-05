import { browserApiUrl } from "@/lib/api/base-url";

/** Settings the browser needs but that must not be baked into the build —
 *  read from the container's environment on every request. Public on purpose:
 *  it only carries the API address every reader's browser already calls. */
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(
    { apiUrl: browserApiUrl() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
