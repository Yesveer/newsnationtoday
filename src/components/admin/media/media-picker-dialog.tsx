"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SafeImage as Image } from "@/components/ui/safe-image";
import { toast } from "sonner";
import { IconCloudUpload, IconSearch } from "@tabler/icons-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdminLang } from "@/components/admin/use-admin-lang";
import { UploadProgressBar, useUploader } from "@/components/admin/upload/upload-progress";
import { ApiError } from "@/lib/api/client";
import * as api from "@/lib/api/admin";

/** What a caller is willing to receive. A cover image slot that accepts a
 *  video ends up with an `<img>` pointing at an .mp4, which renders as
 *  nothing on the website — so the picker filters rather than trusting the
 *  person to avoid the wrong tile. */
export type MediaAccept = "image" | "video" | "all";

const ACCEPT_ATTRIBUTE: Record<MediaAccept, string> = {
  image: "image/*",
  video: "video/*",
  all: "image/*,video/*",
};

function isVideo(mimeType: string): boolean {
  return mimeType.startsWith("video/");
}

function matchesAccept(asset: api.MediaAsset, accept: MediaAccept): boolean {
  if (accept === "all") return true;
  // An asset saved before mime types were recorded falls back to its
  // extension rather than disappearing from the library.
  const video = asset.mimeType
    ? isVideo(asset.mimeType)
    : /\.(mp4|mov|m4v|webm|mkv|avi)$/i.test(asset.url);
  return accept === "video" ? video : !video;
}

/** Pick a file from the newsroom's library, or upload a new one right here.
 *  Story images go to the news storage profile. */
export function MediaPickerDialog({
  open,
  onOpenChange,
  kind = "news",
  accept = "all",
  destination,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind?: api.AssetKind;
  accept?: MediaAccept;
  /** Which news bucket an upload lands in. Omitted, the server picks the
   *  default — which is wrong whenever the reporter chose another one for
   *  the story, and splits one story's media across two buckets. */
  destination?: string;
  onSelect: (asset: { url: string; name: string }) => void;
}) {
  const { t } = useAdminLang();
  const [assets, setAssets] = useState<api.MediaAsset[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const uploader = useUploader();
  const uploading = uploader.uploading;
  const fileInput = useRef<HTMLInputElement>(null);

  const fetchAssets = useCallback(async () => {
    try {
      const page = await api.listMedia({ kind, search: query, limit: 60 });
      return page.items.filter((asset) => matchesAccept(asset, accept));
    } catch {
      return [] as api.MediaAsset[];
    }
  }, [kind, query, accept]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const timer = setTimeout(() => {
      void (async () => {
        const items = await fetchAssets();
        if (!active) return;
        setAssets(items);
        setLoading(false);
      })();
    }, query ? 300 : 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, fetchAssets, query]);

  const upload = async (file: File) => {
    if (!matchesAccept({ mimeType: file.type, url: file.name } as api.MediaAsset, accept)) {
      toast.error(
        accept === "image"
          ? t("यहाँ सिर्फ़ इमेज लग सकती है।", "Only an image can go here.")
          : t("यहाँ सिर्फ़ वीडियो लग सकता है।", "Only a video can go here."),
      );
      return;
    }
    try {
      const asset = await uploader.upload(file, kind, { destination });
      toast.success(t("अपलोड हो गया", "Uploaded"));
      onSelect({ url: asset.url, name: asset.name });
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t("अपलोड नहीं हुआ", "The upload did not go through"),
        { duration: 8000 },
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t("मीडिया लाइब्रेरी", "Media library")}</DialogTitle>
          <DialogDescription>
            {accept === "video"
              ? t(
                  "वीडियो चुनिए या नया अपलोड कीजिए।",
                  "Pick a video or upload a new one.",
                )
              : t(
                  "कवर इमेज चुनिए या नई अपलोड कीजिए — यही वेबसाइट के कार्ड पर दिखेगी।",
                  "Pick a cover image or upload a new one — it shows on the website's cards.",
                )}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <IconSearch className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-text-muted" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("फ़ाइल का नाम खोजें…", "Search file names…")}
              className="pl-8"
            />
          </div>
          <input
            ref={fileInput}
            type="file"
            accept={ACCEPT_ATTRIBUTE[accept]}
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void upload(file);
              event.target.value = "";
            }}
          />
          <Button variant="outline" disabled={uploading} onClick={() => fileInput.current?.click()}>
            <IconCloudUpload className="size-4" />
            {uploading ? t("अपलोड हो रहा है…", "Uploading…") : t("नई अपलोड करें", "Upload new")}
          </Button>
        </div>
        <UploadProgressBar progress={uploader.progress} />

        <ScrollArea className="h-[380px] pr-3">
          {loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {Array.from({ length: 8 }).map((_, index) => (
                <Skeleton key={index} className="aspect-[4/3] w-full" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {assets.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => onSelect({ url: asset.url, name: asset.name })}
                  className="group flex flex-col gap-1 overflow-hidden rounded-lg border border-border text-left transition-colors hover:border-accent"
                >
                  <span className="relative block aspect-[4/3] w-full overflow-hidden bg-surface-muted">
                    {isVideo(asset.mimeType) ? (
                      // A video tile drawn as an <img> is a broken icon; the
                      // first frame is what makes it recognisable.
                      <video
                        src={asset.url}
                        muted
                        playsInline
                        preload="metadata"
                        className="size-full bg-black object-cover"
                      />
                    ) : (
                      <Image
                        src={asset.url}
                        alt={asset.name}
                        fill
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                        sizes="200px"
                        unoptimized
                      />
                    )}
                  </span>
                  <span className="truncate px-2 pb-1.5 text-[11px] text-text-muted">{asset.name}</span>
                </button>
              ))}
            </div>
          )}

          {!loading && assets.length === 0 ? (
            <p className="py-12 text-center text-sm text-text-muted">
              {t(
                "लाइब्रेरी खाली है — ऊपर से अपलोड कीजिए।",
                "The library is empty — upload one from above.",
              )}
            </p>
          ) : null}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
