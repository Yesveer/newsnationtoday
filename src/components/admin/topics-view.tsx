"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  IconAlertTriangle,
  IconArrowDown,
  IconArrowUp,
  IconArrowsMove,
  IconChevronDown,
  IconChevronRight,
  IconEyeOff,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconTrash,
} from "@tabler/icons-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/admin/page-header";
import { TopicIconBadge } from "@/components/admin/topic-icon-badge";
import { CategoryIconPicker } from "@/components/admin/category-icon-picker";
import { useAdminLang } from "@/components/admin/use-admin-lang";
import { ApiError } from "@/lib/api/client";
import * as api from "@/lib/api/admin";
import { childrenOf, flattenTree, pathOf, slugify, subtreeOf } from "@/lib/topic-tree";
import { cn } from "@/lib/cn";

const TOP = "__top__";
const emptyDraft = { slug: "", name: "", nameEn: "", badge: "", color: "#FF5C00", iconUrl: "", parentSlug: "" };

/** Topic hubs: every category's topics as a tree, as deep as needed —
 *  राज्य → उत्तर प्रदेश → लखनऊ → गोमती नगर. What is built here is what the
 *  website's left panel, category pages and topic pages show, and what the
 *  story form offers when filing a story. */
export function TopicsView() {
  const { t, language } = useAdminLang();
  const label = (item: { name: string; nameEn: string }) => (language === "en" ? item.nameEn || item.name : item.name);

  const [categories, setCategories] = useState<api.AdminCategory[]>([]);
  const [allTopics, setAllTopics] = useState<api.AdminTopic[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [loadedKey, setLoadedKey] = useState(-1);
  const [reloads, setReloads] = useState(0);
  const loading = loadedKey !== reloads;

  // Create dialog (parent preset when adding a sub-topic) and move dialog.
  const [draft, setDraft] = useState<typeof emptyDraft | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [draftErrors, setDraftErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [moving, setMoving] = useState<{ topic: api.AdminTopic; parent: string } | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [allCategories, listed] = await Promise.all([api.listCategories(), api.listTopics()]);
        if (!active) return;
        const sorted = [...allCategories].sort((a, b) => a.order - b.order);
        setCategories(sorted);
        setAllTopics(listed.topics);
        setCounts(listed.counts);
        setCategory((current) => current || sorted[0]?.slug || "");
        setError(null);
      } catch (apiError) {
        if (!active) return;
        setError(apiError instanceof ApiError ? apiError.message : t("सर्वर से संपर्क नहीं हो पाया।", "Could not reach the server."));
      }
      if (active) setLoadedKey(reloads);
    })();
    return () => {
      active = false;
    };
  }, [reloads, t]);

  const reload = () => setReloads((value) => value + 1);
  const report = (apiError: unknown, fallback: string) =>
    toast.error(apiError instanceof ApiError ? apiError.message : fallback);

  const topics = useMemo(() => allTopics.filter((topic) => topic.categorySlug === category), [allTopics, category]);
  const current = categories.find((item) => item.slug === category);
  const topicCount = (slug: string) => allTopics.filter((topic) => topic.categorySlug === slug).length;
  const storyCount = (topic: api.AdminTopic) => counts[`${topic.categorySlug}/${topic.slug}`] ?? 0;

  const patch = async (topic: api.AdminTopic, values: Partial<api.AdminTopic>) => {
    setAllTopics((list) => list.map((item) => (item.id === topic.id ? { ...item, ...values } : item)));
    try {
      await api.updateTopic(topic.id, values);
    } catch (apiError) {
      report(apiError, t("बदलाव सेव नहीं हुआ", "Could not save the change"));
      reload();
    }
  };

  // Up/down among the topic's siblings only.
  const move = async (topic: api.AdminTopic, direction: -1 | 1) => {
    const siblings = childrenOf(topics, topic.parentSlug ?? "");
    const index = siblings.findIndex((item) => item.id === topic.id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= siblings.length) return;
    const next = [...siblings];
    [next[index], next[target]] = [next[target], next[index]];
    const order = new Map(next.map((item, position) => [item.id, position + 1]));
    setAllTopics((list) => list.map((item) => (order.has(item.id) ? { ...item, order: order.get(item.id)! } : item)));
    try {
      await api.reorderTopics(category, next.map((item) => item.id));
    } catch (apiError) {
      report(apiError, t("क्रम सेव नहीं हुआ", "Could not save the order"));
      reload();
    }
  };

  const openCreate = (parentSlug = "") => {
    setDraft({ ...emptyDraft, parentSlug });
    setSlugTouched(false);
    setDraftErrors({});
  };

  const create = async () => {
    if (!draft) return;
    setSaving(true);
    setDraftErrors({});
    try {
      await api.createTopic({
        categorySlug: category,
        parentSlug: draft.parentSlug || undefined,
        slug: draft.slug.trim(),
        name: draft.name.trim(),
        nameEn: draft.nameEn.trim() || draft.name.trim(),
        badge: draft.badge.trim(),
        color: draft.color,
        iconUrl: draft.iconUrl,
        visible: true,
      });
      if (draft.parentSlug) {
        setCollapsed((set) => {
          const next = new Set(set);
          next.delete(draft.parentSlug);
          return next;
        });
      }
      setDraft(null);
      toast.success(t("टॉपिक जुड़ गया", "Topic added"));
      reload();
    } catch (apiError) {
      if (apiError instanceof ApiError) {
        setDraftErrors(apiError.fields ?? {});
        toast.error(apiError.message);
      } else {
        toast.error(t("टॉपिक नहीं बना", "Could not create the topic"));
      }
    } finally {
      setSaving(false);
    }
  };

  const saveMove = async () => {
    if (!moving) return;
    const parentSlug = moving.parent === TOP ? "" : moving.parent;
    try {
      await api.updateTopic(moving.topic.id, { parentSlug });
      toast.success(t("टॉपिक की जगह बदल गई", "Topic moved"), {
        description: t("इसकी खबरें भी नई जगह के हिसाब से दिखेंगी।", "Its stories now show under the new place too."),
      });
      setMoving(null);
      reload();
    } catch (apiError) {
      report(apiError, t("टॉपिक नहीं हिला", "Could not move the topic"));
    }
  };

  const remove = async (topic: api.AdminTopic) => {
    if (!window.confirm(t(`“${topic.name}” हटाएं?`, `Delete “${topic.nameEn || topic.name}”?`))) return;
    try {
      await api.deleteTopic(topic.id);
      toast.success(t("टॉपिक हटाया गया", "Topic removed"));
      reload();
    } catch (apiError) {
      report(apiError, t("टॉपिक नहीं हटा", "Could not remove the topic"));
    }
  };

  const toggle = (slug: string) =>
    setCollapsed((set) => {
      const next = new Set(set);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });

  const q = query.trim().toLowerCase();
  const matches = q
    ? topics.filter((topic) => `${topic.name} ${topic.nameEn} ${topic.slug}`.toLowerCase().includes(q))
    : [];

  const row = (topic: api.AdminTopic, depth: number, showPath = false) => {
    const children = childrenOf(topics, topic.slug);
    const siblings = childrenOf(topics, topic.parentSlug ?? "");
    const position = siblings.findIndex((item) => item.id === topic.id);
    const isCollapsed = collapsed.has(topic.slug);
    const path = pathOf(topics, topic.slug);
    const hiddenAbove = path.slice(0, -1).some((item) => !item.visible);

    return (
      <div
        key={topic.id}
        className={cn(
          "flex items-center gap-2 border-b border-border py-2 pr-2 last:border-b-0",
          (!topic.visible || hiddenAbove) && "opacity-60",
        )}
        style={{ paddingLeft: showPath ? 8 : 8 + depth * 22 }}
      >
        <button
          type="button"
          onClick={() => toggle(topic.slug)}
          disabled={children.length === 0 || showPath}
          className="flex size-6 shrink-0 items-center justify-center rounded text-text-muted hover:bg-surface-muted disabled:opacity-0"
          aria-label={isCollapsed ? t("खोलें", "Expand") : t("बंद करें", "Collapse")}
        >
          {isCollapsed ? <IconChevronRight className="size-4" /> : <IconChevronDown className="size-4" />}
        </button>
        <CategoryIconPicker
          iconUrl={topic.iconUrl}
          color={topic.color}
          label={topic.name}
          onChange={(iconUrl) => void patch(topic, { iconUrl })}
          fallback={<TopicIconBadge topic={{ ...topic, badge: topic.badge ?? "", iconUrl: undefined }} />}
        />
        <div className="min-w-0 flex-1">
          <Input
            value={language === "en" ? topic.nameEn : topic.name}
            onChange={(event) =>
              void patch(topic, language === "en" ? { nameEn: event.target.value } : { name: event.target.value })
            }
            className="h-8 max-w-xs"
          />
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-text-muted">
            {showPath && path.length > 1 ? (
              <span>{path.slice(0, -1).map(label).join(" › ")} ›</span>
            ) : null}
            <code>/{topic.categorySlug}/topic/{topic.slug}</code>
            <span>
              · {storyCount(topic)} {t("खबरें", "stories")}
            </span>
            {children.length ? (
              <span>
                · {children.length} {t("सब-टॉपिक", "sub-topics")}
              </span>
            ) : null}
            {hiddenAbove ? <span>· {t("ऊपर वाला टॉपिक छुपा है", "a parent is hidden")}</span> : null}
          </p>
        </div>
        <div className="flex items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon-xs"
            className="size-8 sm:size-7"
            disabled={position <= 0}
            onClick={() => void move(topic, -1)}
            aria-label={t("ऊपर", "Move up")}
          >
            <IconArrowUp className="size-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            className="size-8 sm:size-7"
            disabled={position === siblings.length - 1}
            onClick={() => void move(topic, 1)}
            aria-label={t("नीचे", "Move down")}
          >
            <IconArrowDown className="size-3.5" />
          </Button>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="h-8 px-2 text-[12px]"
          onClick={() => openCreate(topic.slug)}
          title={t("इसके अंदर सब-टॉपिक जोड़ें", "Add a sub-topic inside this one")}
        >
          <IconPlus className="size-3.5" />
          <span className="hidden md:inline">{t("सब-टॉपिक", "Sub-topic")}</span>
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => setMoving({ topic, parent: topic.parentSlug || TOP })}
          aria-label={t("जगह बदलें", "Move to another parent")}
          title={t("जगह बदलें", "Move to another parent")}
        >
          <IconArrowsMove className="size-4" />
        </Button>
        <Switch
          checked={topic.visible}
          onCheckedChange={(checked) => void patch(topic, { visible: checked })}
          aria-label={t("वेबसाइट पर दिखाएं", "Show on the website")}
          title={t("वेबसाइट पर दिखाएं", "Show on the website")}
        />
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-destructive"
          aria-label={t("हटाएं", "Delete")}
          onClick={() => void remove(topic)}
        >
          <IconTrash className="size-4" />
        </Button>
      </div>
    );
  };

  const tree = (parent: string, depth: number): React.ReactNode[] =>
    childrenOf(topics, parent).flatMap((topic) => [
      row(topic, depth),
      ...(collapsed.has(topic.slug) ? [] : tree(topic.slug, depth + 1)),
    ]);

  // Where a topic may move: anywhere in its category except inside itself.
  const moveTargets = moving
    ? flattenTree(topics).filter(({ topic }) => !subtreeOf(topics, moving.topic.slug).has(topic.slug))
    : [];
  const parentOptions = flattenTree(topics);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t("टॉपिक हब", "Topic hubs")}
        description={t(
          "हर कैटेगरी के टॉपिक, और उनके अंदर जितने चाहें उतने सब-टॉपिक। वेबसाइट का बायां पैनल, टॉपिक पेज और खबर का फ़ॉर्म यहीं से बनते हैं।",
          "Each category's topics, with as many levels of sub-topics as you need. The site's left panel, topic pages and the story form all follow this.",
        )}
        actions={
          <>
            <Button variant="outline" size="sm" disabled={loading} onClick={reload}>
              <IconRefresh className="size-4" /> {t("रिफ्रेश", "Refresh")}
            </Button>
            <Button size="sm" disabled={!category} onClick={() => openCreate("")}>
              <IconPlus className="size-4" /> {t("नया टॉपिक", "New topic")}
            </Button>
          </>
        }
      />

      {error ? (
        <p className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-[13px] text-destructive">
          <IconAlertTriangle className="size-4 shrink-0" /> {error}
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        {/* Categories: a list on wide screens, a select on phones. */}
        <Card className="hidden gap-0 py-2 lg:flex">
          {loading && categories.length === 0
            ? Array.from({ length: 8 }).map((_, index) => <Skeleton key={index} className="mx-2 my-1 h-9" />)
            : categories.map((item) => (
                <button
                  key={item.slug}
                  type="button"
                  onClick={() => {
                    setCategory(item.slug);
                    setQuery("");
                  }}
                  className={cn(
                    "mx-2 flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors hover:bg-surface-muted",
                    item.slug === category && "bg-accent/10 font-semibold text-accent",
                  )}
                >
                  <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="flex-1 truncate">{label(item)}</span>
                  {item.visible === false ? (
                    <IconEyeOff className="size-3.5 text-text-muted" aria-label={t("छुपी", "Hidden")} />
                  ) : null}
                  <span className="text-[11px] tabular-nums text-text-muted">{topicCount(item.slug)}</span>
                </button>
              ))}
        </Card>

        <Card className="min-w-0 gap-3">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2 font-display text-base font-bold">
                {current ? label(current) : "—"}
                {current?.visible === false ? (
                  <Badge variant="outline" className="gap-1 text-[11px] font-normal">
                    <IconEyeOff className="size-3" /> {t("बाएं पैनल में छुपी", "Hidden from left panel")}
                  </Badge>
                ) : null}
              </CardTitle>
              <CardDescription>
                {t(
                  `${topics.length} टॉपिक · हर टॉपिक के आगे “सब-टॉपिक” से उसके अंदर नया जोड़ें`,
                  `${topics.length} topics · use “Sub-topic” on any row to add one inside it`,
                )}
              </CardDescription>
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <Select value={category} onValueChange={(value) => setCategory(value)}>
                <SelectTrigger className="h-9 w-full sm:w-44 lg:hidden">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-80">
                  {categories.map((item) => (
                    <SelectItem key={item.slug} value={item.slug}>
                      {label(item)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="relative sm:w-56">
                <IconSearch className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-text-muted" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t("टॉपिक खोजें…", "Search topics…")}
                  className="h-9 pl-8"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="min-w-0 px-2 sm:px-4">
            {loading && topics.length === 0 ? (
              <div className="flex flex-col gap-2">
                {Array.from({ length: 6 }).map((_, index) => (
                  <Skeleton key={index} className="h-12 w-full" />
                ))}
              </div>
            ) : q ? (
              matches.length ? (
                <div className="rounded-lg border border-border">{matches.map((topic) => row(topic, 0, true))}</div>
              ) : (
                <p className="py-10 text-center text-sm text-text-muted">{t("कोई टॉपिक नहीं मिला।", "No topic matches.")}</p>
              )
            ) : topics.length ? (
              <div className="overflow-x-auto rounded-lg border border-border">
                <div className="min-w-[640px]">{tree("", 0)}</div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 py-12 text-center text-sm text-text-muted">
                {t("इस कैटेगरी में अभी कोई टॉपिक नहीं है।", "No topics in this category yet.")}
                <Button size="sm" variant="outline" onClick={() => openCreate("")}>
                  <IconPlus className="size-4" /> {t("पहला टॉपिक जोड़ें", "Add the first topic")}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* New topic */}
      <Dialog open={draft !== null} onOpenChange={(open) => !open && setDraft(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {draft?.parentSlug ? t("नया सब-टॉपिक", "New sub-topic") : t("नया टॉपिक", "New topic")}
            </DialogTitle>
            <DialogDescription>
              {current ? label(current) : ""}
              {draft?.parentSlug
                ? ` › ${pathOf(topics, draft.parentSlug).map(label).join(" › ")}`
                : ""}
            </DialogDescription>
          </DialogHeader>

          {draft ? (
            <div className="flex flex-col gap-3">
              <div className="space-y-1.5">
                <Label>{t("किसके अंदर", "Inside")}</Label>
                <Select
                  value={draft.parentSlug || TOP}
                  onValueChange={(value) => setDraft({ ...draft, parentSlug: value === TOP ? "" : value })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    <SelectItem value={TOP}>{t("सीधे कैटेगरी में", "Directly in the category")}</SelectItem>
                    {parentOptions.map(({ topic, depth }) => (
                      <SelectItem key={topic.slug} value={topic.slug}>
                        <span style={{ paddingLeft: depth * 12 }}>{label(topic)}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-3 rounded-lg border border-border p-2.5">
                <CategoryIconPicker
                  iconUrl={draft.iconUrl}
                  color={draft.color}
                  label={draft.name || t("नया टॉपिक", "New topic")}
                  onChange={(iconUrl) => setDraft({ ...draft, iconUrl })}
                  fallback={
                    <TopicIconBadge
                      topic={{ slug: draft.slug, name: draft.name, nameEn: draft.nameEn, badge: draft.badge, color: draft.color }}
                    />
                  }
                />
                <p className="text-[11.5px] text-text-muted">
                  {t("लोगो पर क्लिक करके अपलोड कीजिए (वैकल्पिक)।", "Click the logo to upload one (optional).")}
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="topic-name">{t("नाम", "Name")}</Label>
                <Input
                  id="topic-name"
                  value={draft.name}
                  onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                  placeholder={t("जैसे: लखनऊ", "e.g. Lucknow")}
                  autoFocus
                />
                {draftErrors.name ? <p className="text-[11.5px] text-destructive">{draftErrors.name}</p> : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="topic-name-en">{t("नाम (English)", "Name (English)")}</Label>
                <Input
                  id="topic-name-en"
                  value={draft.nameEn}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      nameEn: event.target.value,
                      slug: slugTouched ? draft.slug : slugify(event.target.value),
                    })
                  }
                  placeholder="Lucknow"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="topic-slug">{t("स्लग (URL)", "Slug (URL)")}</Label>
                  <Input
                    id="topic-slug"
                    value={draft.slug}
                    onChange={(event) => {
                      setSlugTouched(true);
                      setDraft({ ...draft, slug: event.target.value });
                    }}
                    placeholder="lucknow"
                    className="font-mono text-[13px]"
                  />
                  {draftErrors.slug ? <p className="text-[11.5px] text-destructive">{draftErrors.slug}</p> : null}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="topic-badge">{t("बैज", "Badge")}</Label>
                  <Input
                    id="topic-badge"
                    value={draft.badge}
                    onChange={(event) => setDraft({ ...draft, badge: event.target.value })}
                    placeholder="LKO / 🏏"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="topic-color">{t("रंग", "Colour")}</Label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={draft.color}
                    onChange={(event) => setDraft({ ...draft, color: event.target.value.toUpperCase() })}
                    className="h-9 w-12 cursor-pointer rounded border border-border bg-transparent"
                    aria-label={t("रंग चुनें", "Pick a colour")}
                  />
                  <Input
                    id="topic-color"
                    value={draft.color}
                    onChange={(event) => setDraft({ ...draft, color: event.target.value })}
                    className="font-mono text-[13px]"
                  />
                </div>
                {draftErrors.color ? <p className="text-[11.5px] text-destructive">{draftErrors.color}</p> : null}
              </div>
            </div>
          ) : null}

          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)}>
              {t("रद्द करें", "Cancel")}
            </Button>
            <Button disabled={saving || !draft?.name.trim()} onClick={() => void create()}>
              {saving ? t("जुड़ रहा है…", "Adding…") : t("जोड़ें", "Add")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Move to another parent */}
      <Dialog open={moving !== null} onOpenChange={(open) => !open && setMoving(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("टॉपिक की जगह बदलें", "Move topic")}</DialogTitle>
            <DialogDescription>
              {moving
                ? t(
                    `“${moving.topic.name}” और इसके सारे सब-टॉपिक नई जगह चले जाएंगे।`,
                    `“${moving.topic.nameEn || moving.topic.name}” and all its sub-topics move together.`,
                  )
                : ""}
            </DialogDescription>
          </DialogHeader>
          {moving ? (
            <Select value={moving.parent} onValueChange={(value) => setMoving({ ...moving, parent: value })}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                <SelectItem value={TOP}>{t("सीधे कैटेगरी में", "Directly in the category")}</SelectItem>
                {moveTargets.map(({ topic, depth }) => (
                  <SelectItem key={topic.slug} value={topic.slug}>
                    <span style={{ paddingLeft: depth * 12 }}>{label(topic)}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setMoving(null)}>
              {t("रद्द करें", "Cancel")}
            </Button>
            <Button onClick={() => void saveMove()}>{t("यहाँ ले जाएं", "Move here")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
