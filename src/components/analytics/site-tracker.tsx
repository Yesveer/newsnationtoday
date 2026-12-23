"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { trackVisitUrl } from "@/lib/api/public";

/** Counts every page of the site a reader opens, for Admin → Analytics.
 *
 *  Sends no cookie and nothing about the person: whether this browser was
 *  seen before today and before ever (kept in its own localStorage), and
 *  where the visit came from. Device type is read from the request on the
 *  server. Crawlers that do not run scripts are never counted. */

const DAY_KEY = "nnt-seen-day";
const EVER_KEY = "nnt-seen";
const SESSION_KEY = "nnt-session-started";

function istToday(): string {
  // The newsroom's day, matching how the API buckets visits.
  return new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

function flags() {
  let firstToday = true;
  let firstEver = true;
  let internal = false;
  try {
    const today = istToday();
    firstEver = !localStorage.getItem(EVER_KEY);
    firstToday = localStorage.getItem(DAY_KEY) !== today;
    localStorage.setItem(EVER_KEY, "1");
    localStorage.setItem(DAY_KEY, today);
    // The first page of a tab session carries the real referrer; every page
    // after it is a click inside the site.
    internal = sessionStorage.getItem(SESSION_KEY) === "1";
    sessionStorage.setItem(SESSION_KEY, "1");
  } catch {
    // storage blocked (private mode): count the view, as a new visitor
  }
  return { firstToday, firstEver, internal };
}

export function SiteTracker() {
  const pathname = usePathname();
  const last = useRef<string | null>(null);

  useEffect(() => {
    // One count per page, not per re-render (and not twice in dev's double effects).
    if (last.current === pathname) return;
    last.current = pathname;

    const { firstToday, firstEver, internal } = flags();
    const utm = new URLSearchParams(window.location.search).get("utm_source") ?? "";
    const body = JSON.stringify({
      firstToday,
      firstEver,
      internal,
      ref: internal ? "" : document.referrer,
      utm: internal ? "" : utm,
    });
    // text/plain keeps it a simple request (no CORS preflight), which a
    // keepalive beacon needs in some browsers.
    void trackVisitUrl()
      .then((url) =>
        fetch(url, { method: "POST", body, keepalive: true, headers: { "Content-Type": "text/plain" } }),
      )
      .catch(() => {});
  }, [pathname]);

  return null;
}
