"use client";

import { useEffect } from "react";
import { recordViewUrl } from "@/lib/api/public";

/** Counts one read of a story, from the reader's browser.
 *
 *  Story pages are served from cache, so the API no longer sees each visit;
 *  this is how views keep counting. It also means search-engine crawlers,
 *  which do not run scripts, stop inflating the numbers. Once per story per
 *  tab, so a re-render or a back-and-forth does not count twice. */
export function ViewTracker({ articleId }: { articleId: string }) {
  useEffect(() => {
    const key = `newshub-viewed:${articleId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // storage blocked (private mode) — still count it
    }
    // keepalive: the request survives the reader tapping a link straight away.
    void recordViewUrl(articleId)
      .then((url) => fetch(url, { method: "POST", keepalive: true }))
      .catch(() => {});
  }, [articleId]);

  return null;
}
