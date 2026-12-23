"use client";

import { useEffect, useState } from "react";
import { IconEye } from "@tabler/icons-react";
import { recordViewUrl } from "@/lib/api/public";

/** Counts one read of a story from the reader's browser, and shows the total.
 *
 *  Story pages are served from cache, so the API no longer sees each visit;
 *  this is how views keep counting (and crawlers, which do not run scripts,
 *  stop inflating them). Once per story per tab, so a re-render or a
 *  back-and-forth does not count twice.
 *
 *  The number starts as whatever the cached page was rendered with, then
 *  switches to the live total the API answers with — so a reader sees their
 *  own visit counted, not a figure up to a minute old. */
export function ViewTracker({ articleId, initialViews = 0 }: { articleId: string; initialViews?: number }) {
  const [live, setLive] = useState(0);
  // The cached page can be a minute behind; never show less than the live
  // total this tab already saw.
  const views = Math.max(initialViews, live);

  useEffect(() => {
    // The tab remembers the live total with the "already counted" flag, so a
    // reload shows the same number instead of the older cached one.
    const key = `newshub-viewed:${articleId}`;
    let seen: string | null = null;
    try {
      seen = sessionStorage.getItem(key);
    } catch {
      // storage blocked (private mode) — still count it
    }
    if (seen) {
      const remembered = Number(seen);
      if (remembered > 1) queueMicrotask(() => setLive(remembered));
      return;
    }
    try {
      sessionStorage.setItem(key, "1");
    } catch {}
    // keepalive: the request survives the reader tapping a link straight away.
    void recordViewUrl(articleId)
      .then((url) => fetch(url, { method: "POST", keepalive: true }))
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { views?: number } | null) => {
        if (typeof data?.views !== "number") return;
        setLive(data.views);
        try {
          sessionStorage.setItem(key, String(data.views));
        } catch {}
      })
      .catch(() => {});
  }, [articleId]);

  if (views <= 0) return null;
  return (
    <span className="flex items-center gap-1.5" title={`${views.toLocaleString("en-IN")} बार पढ़ी गई`}>
      <IconEye className="size-3.5 shrink-0" />
      <span className="font-medium text-text tabular-nums">{views.toLocaleString("en-IN")}</span> व्यूज़
    </span>
  );
}
