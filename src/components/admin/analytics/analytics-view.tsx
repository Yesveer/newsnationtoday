"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Cell,
  Line,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import {
  IconArticle,
  IconDownload,
  IconEye,
  IconFileText,
  IconInfoCircle,
  IconRefresh,
  IconUserPlus,
  IconUsers,
} from "@tabler/icons-react";
import { PageHeader } from "@/components/admin/page-header";
import { StatCard } from "@/components/admin/stat-card";
import { useAdminLang } from "@/components/admin/use-admin-lang";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { accentAt } from "@/lib/admin/tone";
import { ApiError } from "@/lib/api/client";
import * as api from "@/lib/api/admin";

// ---------------------------------------------------------------------------
// Dates. Everything is an Indian (IST) calendar day, as the API counts them.
// ---------------------------------------------------------------------------

function istToday(): Date {
  const now = new Date(Date.now() + 5.5 * 3600 * 1000);
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}
const iso = (date: Date) => date.toISOString().slice(0, 10);
const addDays = (date: Date, days: number) => new Date(date.getTime() + days * 86400000);
const monthStart = (year: number, month: number) => new Date(Date.UTC(year, month, 1));
const monthEnd = (year: number, month: number) => new Date(Date.UTC(year, month + 1, 0));

type Preset =
  | "7d"
  | "30d"
  | "90d"
  | "this-month"
  | "last-month"
  | "month"
  | "this-year"
  | "last-year"
  | "year"
  | "all"
  | "custom";

interface Filter {
  preset: Preset;
  month: number; // 0–11, for "month"
  year: number; // for "month" and "year"
  from: string; // for "custom"
  to: string;
}

function rangeOf(filter: Filter, trackingSince: string): { from: string; to: string } {
  const today = istToday();
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();
  switch (filter.preset) {
    case "7d":
      return { from: iso(addDays(today, -6)), to: iso(today) };
    case "30d":
      return { from: iso(addDays(today, -29)), to: iso(today) };
    case "90d":
      return { from: iso(addDays(today, -89)), to: iso(today) };
    case "this-month":
      return { from: iso(monthStart(y, m)), to: iso(today) };
    case "last-month":
      return { from: iso(monthStart(y, m - 1)), to: iso(monthEnd(y, m - 1)) };
    case "month":
      return { from: iso(monthStart(filter.year, filter.month)), to: iso(monthEnd(filter.year, filter.month)) };
    case "this-year":
      return { from: `${y}-01-01`, to: iso(today) };
    case "last-year":
      return { from: `${y - 1}-01-01`, to: `${y - 1}-12-31` };
    case "year":
      return { from: `${filter.year}-01-01`, to: `${filter.year}-12-31` };
    case "all":
      return { from: trackingSince || iso(addDays(today, -364)), to: iso(today) };
    case "custom":
      return { from: filter.from, to: filter.to };
  }
}

// ---------------------------------------------------------------------------
// Labels
// ---------------------------------------------------------------------------

const SOURCE_LABELS: Record<string, [string, string]> = {
  direct: ["सीधे (डायरेक्ट)", "Direct"],
  internal: ["साइट के अंदर से", "Within the site"],
  google: ["Google", "Google"],
  facebook: ["Facebook", "Facebook"],
  instagram: ["Instagram", "Instagram"],
  whatsapp: ["WhatsApp", "WhatsApp"],
  twitter: ["X (Twitter)", "X (Twitter)"],
  youtube: ["YouTube", "YouTube"],
  telegram: ["Telegram", "Telegram"],
  linkedin: ["LinkedIn", "LinkedIn"],
  bing: ["Bing", "Bing"],
  "other-search": ["दूसरे सर्च इंजन", "Other search"],
  campaign: ["कैंपेन लिंक", "Campaign links"],
  other: ["दूसरी वेबसाइटें", "Other websites"],
};

const DEVICE_LABELS: Record<string, [string, string]> = {
  mobile: ["मोबाइल", "Mobile"],
  desktop: ["डेस्कटॉप", "Desktop"],
  tablet: ["टैबलेट", "Tablet"],
};

const num = (value: number) => value.toLocaleString("en-IN");

/** Percent change against the previous period, or undefined when there is
 *  nothing to compare with. */
function change(current: number, previous: number): number | undefined {
  if (previous <= 0) return undefined;
  return ((current - previous) / previous) * 100;
}

// ---------------------------------------------------------------------------

type Metric = "pageViews" | "views" | "visitors" | "stories";

export function AnalyticsView() {
  const { t, language } = useAdminLang();
  const locale = language === "en" ? "en-IN" : "hi-IN";
  const today = istToday();

  const [filter, setFilter] = useState<Filter>({
    preset: "30d",
    month: today.getUTCMonth(),
    year: today.getUTCFullYear(),
    from: iso(addDays(today, -29)),
    to: iso(today),
  });
  const [metrics, setMetrics] = useState<Metric[]>(["pageViews", "views", "visitors"]);
  const [data, setData] = useState<api.Analytics | null>(null);
  const [mostRead, setMostRead] = useState<api.TopStory[]>([]);
  const [error, setError] = useState<string | null>(null);
  // Which request the shown data answers; loading is "the latest request has
  // not answered yet", so no state is set before the fetch returns.
  const [loadedKey, setLoadedKey] = useState("");
  const [reloads, setReloads] = useState(0);

  const range = useMemo(() => rangeOf(filter, data?.trackingSince ?? ""), [filter, data?.trackingSince]);
  const rangeValid = Boolean(range.from && range.to && range.from <= range.to);
  const requestKey = `${range.from}|${range.to}|${reloads}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    if (!rangeValid) return;
    let active = true;
    void (async () => {
      try {
        const [result, allTime] = await Promise.all([
          api.getAnalytics(range.from, range.to),
          api.getMostRead().catch(() => [] as api.TopStory[]),
        ]);
        if (!active) return;
        setData(result);
        setMostRead(allTime);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : t("डेटा नहीं मिला", "Could not load analytics"));
      }
      if (active) setLoadedKey(requestKey);
    })();
    return () => {
      active = false;
    };
  }, [range.from, range.to, rangeValid, requestKey, t]);

  // Years to offer: from the first counted year to now.
  const firstYear = Number((data?.trackingSince || iso(today)).slice(0, 4));
  const years: number[] = [];
  for (let year = today.getUTCFullYear(); year >= Math.min(firstYear, today.getUTCFullYear()); year--) {
    years.push(year);
  }
  const monthNames = Array.from({ length: 12 }, (_, index) =>
    new Date(Date.UTC(2024, index, 1)).toLocaleDateString(locale, { month: "long", timeZone: "UTC" }),
  );

  const formatPeriod = (period: string, long = false) => {
    if (period.length === 7) {
      const [year, month] = period.split("-").map(Number);
      return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString(locale, {
        month: long ? "long" : "short",
        year: "numeric",
        timeZone: "UTC",
      });
    }
    return new Date(`${period}T00:00:00Z`).toLocaleDateString(locale, {
      day: "numeric",
      month: long ? "long" : "short",
      ...(long ? { year: "numeric" } : {}),
      timeZone: "UTC",
    });
  };

  const downloadCsv = () => {
    if (!data) return;
    const header = "period,page_views,story_views,visitors,new_visitors,stories_published";
    const lines = data.series.map((point) =>
      [point.period, point.pageViews, point.views, point.visitors, point.newVisitors, point.stories].join(","),
    );
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `analytics-${data.from}-to-${data.to}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const filters = (
    <div className="flex flex-wrap items-end gap-2">
      <Select value={filter.preset} onValueChange={(value) => setFilter({ ...filter, preset: value as Preset })}>
        <SelectTrigger className="w-[190px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="7d">{t("पिछले 7 दिन", "Last 7 days")}</SelectItem>
          <SelectItem value="30d">{t("पिछले 30 दिन", "Last 30 days")}</SelectItem>
          <SelectItem value="90d">{t("पिछले 90 दिन", "Last 90 days")}</SelectItem>
          <SelectItem value="this-month">{t("इस महीने", "This month")}</SelectItem>
          <SelectItem value="last-month">{t("पिछले महीने", "Last month")}</SelectItem>
          <SelectItem value="month">{t("कोई महीना चुनें", "Pick a month")}</SelectItem>
          <SelectItem value="this-year">{t("इस साल", "This year")}</SelectItem>
          <SelectItem value="last-year">{t("पिछले साल", "Last year")}</SelectItem>
          <SelectItem value="year">{t("कोई साल चुनें", "Pick a year")}</SelectItem>
          <SelectItem value="all">{t("शुरुआत से अब तक", "All time")}</SelectItem>
          <SelectItem value="custom">{t("अपनी तारीखें", "Custom dates")}</SelectItem>
        </SelectContent>
      </Select>

      {filter.preset === "month" ? (
        <Select value={String(filter.month)} onValueChange={(value) => setFilter({ ...filter, month: Number(value) })}>
          <SelectTrigger className="w-[140px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {monthNames.map((name, index) => (
              <SelectItem key={name} value={String(index)}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}

      {filter.preset === "month" || filter.preset === "year" ? (
        <Select value={String(filter.year)} onValueChange={(value) => setFilter({ ...filter, year: Number(value) })}>
          <SelectTrigger className="w-[100px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {years.map((year) => (
              <SelectItem key={year} value={String(year)}>
                {year}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}

      {filter.preset === "custom" ? (
        <>
          <Input
            type="date"
            aria-label={t("कब से", "From")}
            value={filter.from}
            max={filter.to || iso(today)}
            onChange={(event) => setFilter({ ...filter, from: event.target.value })}
            className="w-[150px]"
          />
          <Input
            type="date"
            aria-label={t("कब तक", "To")}
            value={filter.to}
            min={filter.from}
            max={iso(today)}
            onChange={(event) => setFilter({ ...filter, to: event.target.value })}
            className="w-[150px]"
          />
        </>
      ) : null}

      <Button variant="outline" size="icon" onClick={() => setReloads((count) => count + 1)} aria-label={t("रीफ़्रेश", "Refresh")}>
        <IconRefresh className="size-4" />
      </Button>
      <Button variant="outline" size="sm" onClick={downloadCsv} disabled={!data}>
        <IconDownload className="size-4" /> CSV
      </Button>
    </div>
  );

  const header = (
    <PageHeader
      title={t("एनालिटिक्स", "Analytics")}
      description={
        data
          ? `${formatPeriod(data.from, true)} – ${formatPeriod(data.to, true)} · ${t("भारतीय समय (IST)", "Indian time (IST)")}`
          : t("वेबसाइट पर कितने लोग आए, क्या पढ़ा और कहाँ से आए", "Who visited the site, what they read and where they came from")
      }
      actions={filters}
    />
  );

  if (!rangeValid) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <p className="text-sm text-text-muted">{t("शुरुआत की तारीख अंत से पहले होनी चाहिए।", "Pick a start date before the end date.")}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <Card>
          <CardContent className="py-8 text-center text-sm text-destructive">{error}</CardContent>
        </Card>
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-24 w-full" />
          ))}
        </div>
        <Skeleton className="h-[360px] w-full" />
      </div>
    );
  }
  if (!data) return null;

  const { totals, previous } = data;
  const pagesPerVisitor = totals.visitors > 0 ? totals.pageViews / totals.visitors : 0;
  const prevPagesPerVisitor = previous.visitors > 0 ? previous.pageViews / previous.visitors : 0;
  // Site-wide counting (page views, visitors, devices, sources) began after
  // story views did; say so rather than show zeroes as if nobody came.
  const detailedMissing = !data.detailedSince || data.detailedSince > data.from;
  const sourceTotal = data.sources.reduce((sum, row) => sum + row.count, 0);
  const deviceTotal = data.devices.reduce((sum, row) => sum + row.count, 0);
  const peakHour = data.hours.reduce((best, count, hour) => (count > data.hours[best] ? hour : best), 0);

  const seriesConfig = {
    pageViews: { label: t("पेज व्यूज़", "Page views"), color: accentAt(100) },
    views: { label: t("खबर व्यूज़", "Story views"), color: accentAt(60) },
    visitors: { label: t("विज़िटर", "Visitors"), color: "var(--text)" },
    stories: { label: t("खबरें छपीं", "Stories published"), color: "var(--text-muted)" },
  } satisfies ChartConfig;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {header}

      {detailedMissing ? (
        <div className="flex items-start gap-2 rounded-lg border border-border bg-surface-muted px-3 py-2.5 text-[12.5px] text-text-muted">
          <IconInfoCircle className="mt-0.5 size-4 shrink-0" />
          <span>
            {data.detailedSince
              ? t(
                  `पेज व्यूज़, विज़िटर, डिवाइस और सोर्स ${formatPeriod(data.detailedSince, true)} से गिने जा रहे हैं। उससे पहले के दिनों में सिर्फ़ खबर व्यूज़ हैं।`,
                  `Page views, visitors, devices and sources are counted since ${formatPeriod(data.detailedSince, true)}. Days before that have story views only.`,
                )
              : t(
                  "पेज व्यूज़, विज़िटर, डिवाइस और सोर्स की गिनती अभी शुरू हुई है — नए अपडेट के बाद आने वाले पाठकों से ये भरने लगेंगे। खबर व्यूज़ पहले से गिने जा रहे हैं।",
                  "Page views, visitors, devices and sources have just started counting — they fill in as readers arrive after this update. Story views were already being counted.",
                )}
          </span>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label={t("पेज व्यूज़", "Page views")}
          value={num(totals.pageViews)}
          trend={change(totals.pageViews, previous.pageViews)}
          hint={t("पिछली अवधि से", "vs previous period")}
          icon={<IconEye className="size-5" />}
        />
        <StatCard
          label={t("खबर व्यूज़", "Story views")}
          value={num(totals.views)}
          trend={change(totals.views, previous.views)}
          hint={t("पिछली अवधि से", "vs previous period")}
          icon={<IconArticle className="size-5" />}
        />
        <StatCard
          label={t("विज़िटर", "Visitors")}
          value={num(totals.visitors)}
          trend={change(totals.visitors, previous.visitors)}
          hint={t("रोज़ के यूनिक, जोड़कर", "daily uniques, summed")}
          icon={<IconUsers className="size-5" />}
        />
        <StatCard
          label={t("नए विज़िटर", "New visitors")}
          value={num(totals.newVisitors)}
          trend={change(totals.newVisitors, previous.newVisitors)}
          hint={t("पहली बार आए", "first visit ever")}
          icon={<IconUserPlus className="size-5" />}
        />
        <StatCard
          label={t("पेज / विज़िटर", "Pages / visitor")}
          value={pagesPerVisitor ? pagesPerVisitor.toFixed(1) : "—"}
          trend={change(pagesPerVisitor, prevPagesPerVisitor)}
          hint={t("कितना पढ़ते हैं", "how much they read")}
          icon={<IconFileText className="size-5" />}
        />
        <StatCard
          label={t("खबरें छपीं", "Stories published")}
          value={num(totals.stories)}
          trend={change(totals.stories, previous.stories)}
          hint={t("इस अवधि में", "in this period")}
          icon={<IconArticle className="size-5" />}
        />
      </div>

      {/* The main line: one point per day, or per month for long ranges. */}
      <Card className="min-w-0 gap-4">
        <CardHeader className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="font-display text-base font-bold">
              {data.granularity === "month" ? t("ट्रैफ़िक — महीने वार", "Traffic by month") : t("ट्रैफ़िक — दिन वार", "Traffic by day")}
            </CardTitle>
            <CardDescription>
              {t("जो लाइन देखनी है उसे चुनें", "Choose the lines to show")}
            </CardDescription>
          </div>
          <ToggleGroup
            type="multiple"
            variant="outline"
            size="sm"
            value={metrics}
            onValueChange={(value) => value.length && setMetrics(value as Metric[])}
            className="max-w-full overflow-x-auto"
          >
            {(Object.keys(seriesConfig) as Metric[]).map((key) => (
              <ToggleGroupItem key={key} value={key} className="px-2.5 text-[12px]">
                {seriesConfig[key].label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </CardHeader>
        <CardContent className="min-w-0">
          <ChartContainer config={seriesConfig} className="h-[320px] w-full min-w-0">
            <ComposedChart data={data.series} margin={{ left: 4, right: 8, top: 4 }}>
              <defs>
                <linearGradient id="fillPageViews" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-pageViews)" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="var(--color-pageViews)" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="fillStoryViews" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-views)" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="var(--color-views)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="period"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={24}
                tickFormatter={(value: string) => formatPeriod(value)}
              />
              <YAxis
                yAxisId="traffic"
                tickLine={false}
                axisLine={false}
                width={48}
                allowDecimals={false}
                tickFormatter={(value: number) => (value >= 1000 ? `${Math.round(value / 100) / 10}k` : String(value))}
              />
              <YAxis yAxisId="stories" orientation="right" hide allowDecimals={false} />
              <ChartTooltip
                content={<ChartTooltipContent labelFormatter={(value) => formatPeriod(String(value), true)} />}
              />
              <ChartLegend content={<ChartLegendContent />} />
              {metrics.includes("stories") ? (
                <Bar yAxisId="stories" dataKey="stories" fill="var(--color-stories)" opacity={0.35} radius={[3, 3, 0, 0]} />
              ) : null}
              {metrics.includes("pageViews") ? (
                <Area
                  yAxisId="traffic"
                  dataKey="pageViews"
                  type="monotone"
                  stroke="var(--color-pageViews)"
                  strokeWidth={2}
                  fill="url(#fillPageViews)"
                />
              ) : null}
              {metrics.includes("views") ? (
                <Area
                  yAxisId="traffic"
                  dataKey="views"
                  type="monotone"
                  stroke="var(--color-views)"
                  strokeWidth={2}
                  fill="url(#fillStoryViews)"
                />
              ) : null}
              {metrics.includes("visitors") ? (
                <Line
                  yAxisId="traffic"
                  dataKey="visitors"
                  type="monotone"
                  stroke="var(--color-visitors)"
                  strokeWidth={1.75}
                  strokeDasharray="4 3"
                  dot={false}
                />
              ) : null}
            </ComposedChart>
          </ChartContainer>
        </CardContent>
      </Card>

      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <BreakdownCard
          title={t("विज़िटर कहाँ से आए", "Where visitors came from")}
          description={t("पेज व्यूज़, सोर्स के हिसाब से", "Page views by source")}
          rows={data.sources.map((row) => ({
            name: SOURCE_LABELS[row.key] ? t(...SOURCE_LABELS[row.key]) : row.key,
            count: row.count,
          }))}
          total={sourceTotal}
          empty={t("अभी कोई डेटा नहीं", "No data yet")}
        />
        <Card className="min-w-0 gap-4">
          <CardHeader>
            <CardTitle className="font-display text-base font-bold">{t("डिवाइस", "Devices")}</CardTitle>
            <CardDescription>{t("किस पर पढ़ा गया", "What readers used")}</CardDescription>
          </CardHeader>
          <CardContent className="grid min-w-0 items-center gap-4 sm:grid-cols-[200px_minmax(0,1fr)]">
            {deviceTotal ? (
              <>
                <ChartContainer config={{ count: { label: t("पेज व्यूज़", "Page views") } }} className="mx-auto aspect-square h-[180px]">
                  <PieChart>
                    <ChartTooltip content={<ChartTooltipContent nameKey="name" hideLabel />} />
                    <Pie
                      data={data.devices.map((row) => ({
                        name: DEVICE_LABELS[row.key] ? t(...DEVICE_LABELS[row.key]) : row.key,
                        count: row.count,
                      }))}
                      dataKey="count"
                      nameKey="name"
                      innerRadius={50}
                      strokeWidth={2}
                    >
                      {data.devices.map((row, index) => (
                        <Cell key={row.key} fill={accentAt(Math.max(30, 100 - index * 30))} />
                      ))}
                    </Pie>
                  </PieChart>
                </ChartContainer>
                <ul className="space-y-2 text-sm">
                  {data.devices.map((row, index) => (
                    <li key={row.key} className="flex items-center gap-2">
                      <span className="size-2.5 rounded-full" style={{ background: accentAt(Math.max(30, 100 - index * 30)) }} />
                      <span className="flex-1">{DEVICE_LABELS[row.key] ? t(...DEVICE_LABELS[row.key]) : row.key}</span>
                      <span className="tabular-nums text-text-muted">{Math.round((row.count / deviceTotal) * 100)}%</span>
                      <span className="w-16 text-right font-semibold tabular-nums">{num(row.count)}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="py-10 text-center text-sm text-text-muted sm:col-span-2">{t("अभी कोई डेटा नहीं", "No data yet")}</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <BreakdownCard
          title={t("कैटेगरी", "Categories")}
          description={t("किस सेक्शन की खबरें पढ़ी गईं", "Story views by section")}
          rows={data.categories.map((row) => ({ name: row.label || row.key, count: row.count }))}
          total={data.categories.reduce((sum, row) => sum + row.count, 0)}
          empty={t("अभी कोई डेटा नहीं", "No data yet")}
        />
        <Card className="min-w-0 gap-4">
          <CardHeader>
            <CardTitle className="font-display text-base font-bold">{t("किस समय आते हैं", "When readers come")}</CardTitle>
            <CardDescription>
              {deviceTotal
                ? t(
                    `सबसे ज़्यादा ${peakHour}:00–${peakHour + 1}:00 बजे (IST)`,
                    `Busiest at ${peakHour}:00–${peakHour + 1}:00 IST`,
                  )
                : t("घंटे के हिसाब से पेज व्यूज़ (IST)", "Page views by hour (IST)")}
            </CardDescription>
          </CardHeader>
          <CardContent className="min-w-0">
            <ChartContainer config={{ count: { label: t("पेज व्यूज़", "Page views"), color: accentAt(80) } }} className="h-[220px] w-full min-w-0">
              <BarChart data={data.hours.map((count, hour) => ({ hour: String(hour).padStart(2, "0"), count }))}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="hour" tickLine={false} axisLine={false} interval={2} tick={{ fontSize: 11 }} />
                <YAxis hide allowDecimals={false} />
                <ChartTooltip content={<ChartTooltipContent labelFormatter={(value) => `${value}:00 IST`} />} />
                <Bar dataKey="count" fill="var(--color-count)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <StoryList
          title={t("इस अवधि की टॉप खबरें", "Top stories in this period")}
          stories={data.topStories}
          empty={t(
            "इस अवधि के लिए खबर-वार गिनती नहीं है — ये इस अपडेट के बाद से गिनी जा रही है।",
            "No per-story counts for this period — they are counted from this update on.",
          )}
          locale={locale}
        />
        <StoryList
          title={t("अब तक सबसे ज़्यादा पढ़ी गई", "Most read of all time")}
          stories={mostRead}
          empty={t("अभी कोई डेटा नहीं", "No data yet")}
          locale={locale}
        />
      </div>
    </div>
  );
}

function BreakdownCard({
  title,
  description,
  rows,
  total,
  empty,
}: {
  title: string;
  description: string;
  rows: { name: string; count: number }[];
  total: number;
  empty: string;
}) {
  const shown = rows.slice(0, 10);
  return (
    <Card className="min-w-0 gap-4">
      <CardHeader>
        <CardTitle className="font-display text-base font-bold">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="min-w-0">
        {total ? (
          <ul className="space-y-2.5">
            {shown.map((row, index) => {
              const share = (row.count / total) * 100;
              return (
                <li key={row.name} className="text-sm">
                  <div className="mb-1 flex items-center gap-2">
                    <span className="flex-1 truncate">{row.name}</span>
                    <span className="text-[12px] tabular-nums text-text-muted">{share.toFixed(share < 10 ? 1 : 0)}%</span>
                    <span className="w-16 text-right font-semibold tabular-nums">{num(row.count)}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.max(share, 1)}%`, background: accentAt(Math.max(35, 100 - index * 8)) }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="py-10 text-center text-sm text-text-muted">{empty}</p>
        )}
      </CardContent>
    </Card>
  );
}

function StoryList({
  title,
  stories,
  empty,
  locale,
}: {
  title: string;
  stories: api.TopStory[];
  empty: string;
  locale: string;
}) {
  return (
    <Card className="min-w-0 gap-3">
      <CardHeader>
        <CardTitle className="font-display text-base font-bold">{title}</CardTitle>
      </CardHeader>
      <CardContent className="min-w-0">
        {stories.length ? (
          <ol className="divide-y divide-border">
            {stories.map((story, index) => (
              <li key={story.id} className="flex items-start gap-3 py-2.5">
                <span className="w-5 shrink-0 pt-0.5 text-right text-[12px] font-bold tabular-nums text-text-muted">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/${story.category}/${story.slug}`}
                    target="_blank"
                    className="line-clamp-2 text-[13.5px] font-medium leading-snug hover:text-accent"
                  >
                    {story.title}
                  </Link>
                  {story.publishedAt ? (
                    <p className="mt-0.5 text-[11.5px] text-text-muted">
                      {new Date(story.publishedAt).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" })}
                    </p>
                  ) : null}
                </div>
                <span className="shrink-0 text-[13px] font-semibold tabular-nums">{num(story.views)}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="py-8 text-center text-sm text-text-muted">{empty}</p>
        )}
      </CardContent>
    </Card>
  );
}
