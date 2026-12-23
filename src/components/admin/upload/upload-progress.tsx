"use client";

import { useCallback, useState } from "react";
import { IconLoader2 } from "@tabler/icons-react";
import { useAdminLang } from "@/components/admin/use-admin-lang";
import * as api from "@/lib/api/admin";
import { cn } from "@/lib/cn";

/** What an in-flight upload looks like to the page. */
export interface UploadState extends api.UploadProgress {
  name: string;
  /** For a batch: which file of how many, e.g. 2 of 5. */
  index?: number;
  count?: number;
}

/** One place for every upload in the portal: the story form, the media
 *  library and picker, logos, icons and profile photos.
 *
 *  `upload` behaves exactly like `api.uploadMedia` but keeps `progress` up to
 *  date while it runs, so the caller can render <UploadProgressBar>. */
export function useUploader() {
  const [progress, setProgress] = useState<UploadState | null>(null);

  const upload = useCallback(
    async (
      file: File,
      kind: api.AssetKind = "portal",
      options: { purpose?: "avatar"; destination?: string; index?: number; count?: number } = {},
    ) => {
      const { purpose, destination, index, count } = options;
      setProgress({ name: file.name, phase: "sending", loaded: 0, total: file.size, percent: 0, index, count });
      try {
        return await api.uploadMedia(file, kind, purpose, destination, (next) =>
          setProgress({ ...next, name: file.name, index, count }),
        );
      } finally {
        setProgress(null);
      }
    },
    [],
  );

  return { upload, progress, uploading: progress !== null };
}

function megabytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** A progress bar for one upload: spinner, file name, percent and size while
 *  the bytes go up, then an animated bar while the server stores the file. */
export function UploadProgressBar({ progress, className }: { progress: UploadState | null; className?: string }) {
  const { t } = useAdminLang();
  if (!progress) return null;

  const processing = progress.phase === "processing";
  const batch = progress.count && progress.count > 1 ? ` (${progress.index ?? 1}/${progress.count})` : "";

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn("flex flex-col gap-1.5 rounded-lg border border-border bg-surface-muted/60 px-3 py-2", className)}
    >
      <div className="flex items-center gap-2 text-[12.5px]">
        <IconLoader2 className="size-4 shrink-0 animate-spin text-accent" />
        <span className="min-w-0 flex-1 truncate font-medium text-text" title={progress.name}>
          {progress.name}
          {batch}
        </span>
        <span className="shrink-0 tabular-nums text-text-muted">
          {processing
            ? t("सर्वर पर सेव हो रहा है…", "Saving on the server…")
            : `${progress.percent}% · ${megabytes(progress.loaded)} / ${megabytes(progress.total)}`}
        </span>
      </div>
      <div className="relative h-1.5 overflow-hidden rounded-full bg-border">
        {processing ? (
          <div className="absolute inset-y-0 w-1/3 animate-[upload-indeterminate_1.1s_ease-in-out_infinite] rounded-full bg-accent" />
        ) : (
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-200"
            style={{ width: `${Math.max(2, progress.percent)}%` }}
          />
        )}
      </div>
    </div>
  );
}
