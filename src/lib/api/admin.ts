import { apiFetch, apiUpload, setAccessToken, type UploadProgress } from "@/lib/api/client";
import { notifySessionChanged } from "@/lib/api/session-flag";
import type {
  AdminUser,
  AuditLog,
  NewsItem,
  NewsStatus,
  UserAddress,
  UserEmergencyContact,
  UserIdentity,
  UserRole,
  UserStatus,
} from "@/types/admin";
import type { Permission } from "@/lib/admin/permissions";

/** The user shape the Go API returns. */
interface ApiUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  desk?: string;
  phone?: string;
  avatarUrl?: string;
  storiesCount: number;
  lastActiveAt?: string;
  createdAt: string;
  updatedAt: string;

  altPhone?: string;
  reportingArea?: string;
  employeeId?: string;
  dateOfBirth?: string;
  gender?: string;
  bloodGroup?: string;
  bio?: string;
  address?: UserAddress;
  identity?: UserIdentity;
  emergencyContact?: UserEmergencyContact;
  identityMasked?: boolean;
}

/** The portal's own `AdminUser` calls it `joinedAt`; the API calls it
 *  `createdAt`. One mapping here keeps every component unchanged. */
export function toAdminUser(user: ApiUser): AdminUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    avatarUrl: user.avatarUrl,
    desk: user.desk,
    phone: user.phone,
    joinedAt: user.createdAt,
    lastActiveAt: user.lastActiveAt,
    storiesCount: user.storiesCount,

    altPhone: user.altPhone,
    reportingArea: user.reportingArea,
    employeeId: user.employeeId,
    dateOfBirth: user.dateOfBirth,
    gender: user.gender,
    bloodGroup: user.bloodGroup,
    bio: user.bio,
    address: user.address,
    identity: user.identity,
    emergencyContact: user.emergencyContact,
    identityMasked: user.identityMasked,
  };
}

/** The optional half of a profile — everything an administrator or the person
 *  can fill in beyond name, email and role. */
export interface UserProfileInput {
  phone?: string;
  altPhone?: string;
  desk?: string;
  reportingArea?: string;
  employeeId?: string;
  dateOfBirth?: string;
  gender?: string;
  bloodGroup?: string;
  bio?: string;
  avatarUrl?: string;
  address?: UserAddress;
  identity?: UserIdentity;
  emergencyContact?: UserEmergencyContact;
}

interface SessionResponse {
  user: ApiUser;
  permissions: Permission[];
  accessToken: string;
}

export interface Session {
  user: AdminUser;
  permissions: Permission[];
}

export async function login(email: string, password: string): Promise<Session> {
  const data = await apiFetch<SessionResponse>("/auth/login", {
    method: "POST",
    auth: false,
    body: { email, password },
  });
  setAccessToken(data.accessToken);
  // The API just set the readable session cookie — tell any open menu.
  notifySessionChanged();
  return { user: toAdminUser(data.user), permissions: data.permissions };
}

export async function me(): Promise<Session> {
  const data = await apiFetch<{ user: ApiUser; permissions: Permission[] }>("/auth/me");
  return { user: toAdminUser(data.user), permissions: data.permissions };
}

export async function logout(): Promise<void> {
  try {
    await apiFetch("/auth/logout", { method: "POST" });
  } finally {
    setAccessToken(null);
    notifySessionChanged();
  }
}

/** The only fields a person may change about their own account.
 *
 *  Name, email, role, the ID numbers, the emergency contact and the staff ID
 *  are the personnel record — an administrator sets those. The API refuses
 *  them, and the body is built from this list rather than from whatever the
 *  page happens to hold, so a locked field cannot be sent by accident. */
const SELF_EDITABLE = [
  "phone",
  "altPhone",
  "desk",
  "reportingArea",
  "dateOfBirth",
  "gender",
  "bio",
  "avatarUrl",
  "address",
] as const;

export type ProfileInput = Pick<UserProfileInput, (typeof SELF_EDITABLE)[number]>;

/** Self-service profile edit. */
export async function updateProfile(input: UserProfileInput): Promise<Session> {
  const body: Record<string, unknown> = {};
  for (const key of SELF_EDITABLE) {
    if (input[key] !== undefined) body[key] = input[key];
  }

  const data = await apiFetch<{ user: ApiUser; permissions: Permission[] }>("/auth/me", {
    method: "PATCH",
    body,
  });
  return { user: toAdminUser(data.user), permissions: data.permissions };
}

export async function changePassword(currentPassword: string, newPassword: string) {
  return apiFetch<{ message: string }>("/auth/change-password", {
    method: "POST",
    body: { currentPassword, newPassword },
  });
}

export async function acceptInvite(token: string, password: string) {
  return apiFetch<{ message: string }>("/auth/accept-invite", {
    method: "POST",
    auth: false,
    body: { token, password },
  });
}

// ---- users (administrator only) -------------------------------------------

export interface ListUsersParams {
  search?: string;
  role?: UserRole | "";
  status?: UserStatus | "";
  page?: number;
  limit?: number;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

function toQuery(params: Record<string, string | number | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  const serialized = query.toString();
  return serialized ? `?${serialized}` : "";
}

export async function listUsers(params: ListUsersParams = {}): Promise<Paged<AdminUser>> {
  const data = await apiFetch<{
    users: ApiUser[];
    meta: { total: number; page: number; limit: number };
  }>(`/users${toQuery({ ...params })}`);

  return {
    items: data.users.map(toAdminUser),
    total: data.meta.total,
    page: data.meta.page,
    limit: data.meta.limit,
  };
}

export interface CreateUserInput extends UserProfileInput {
  name: string;
  email: string;
  role: UserRole;
  /** Left empty, the API creates an invited account and returns an invite token. */
  password?: string;
}

export interface CreateUserResult {
  user: AdminUser;
  inviteToken?: string;
  inviteExpiresAt?: string;
  /** True when the API also emailed the invite or the password. */
  emailSent?: boolean;
}

export async function createUser(input: CreateUserInput): Promise<CreateUserResult> {
  const data = await apiFetch<{
    user: ApiUser;
    inviteToken?: string;
    inviteExpiresAt?: string;
    emailSent?: boolean;
  }>("/users", { method: "POST", body: input });

  return {
    user: toAdminUser(data.user),
    inviteToken: data.inviteToken,
    inviteExpiresAt: data.inviteExpiresAt,
    emailSent: data.emailSent,
  };
}

/** Full profile of one person — an administrator sees the real ID numbers here. */
export async function getUser(id: string): Promise<AdminUser> {
  const data = await apiFetch<{ user: ApiUser }>(`/users/${id}`);
  return toAdminUser(data.user);
}

export async function updateUser(id: string, input: UserProfileInput & { name?: string; email?: string }) {
  const data = await apiFetch<{ user: ApiUser }>(`/users/${id}`, { method: "PATCH", body: input });
  return toAdminUser(data.user);
}

export async function updateUserRole(id: string, role: UserRole): Promise<AdminUser> {
  const data = await apiFetch<{ user: ApiUser }>(`/users/${id}/role`, { method: "PATCH", body: { role } });
  return toAdminUser(data.user);
}

export async function updateUserStatus(id: string, status: "active" | "suspended"): Promise<AdminUser> {
  const data = await apiFetch<{ user: ApiUser }>(`/users/${id}/status`, { method: "PATCH", body: { status } });
  return toAdminUser(data.user);
}

export async function resetUserPassword(id: string) {
  return apiFetch<{ message: string; temporaryPassword: string; emailSent?: boolean }>(
    `/users/${id}/reset-password`,
    { method: "POST" },
  );
}

export async function deleteUser(id: string) {
  return apiFetch<{ message: string }>(`/users/${id}`, { method: "DELETE" });
}

// ---- audit logs (administrator only) --------------------------------------

export interface ListAuditParams {
  search?: string;
  action?: string;
  severity?: string;
  page?: number;
  limit?: number;
}

export async function listAuditLogs(params: ListAuditParams = {}): Promise<Paged<AuditLog>> {
  const data = await apiFetch<{
    logs: AuditLog[];
    meta: { total: number; page: number; limit: number };
  }>(`/audit-logs${toQuery({ ...params })}`);

  return { items: data.logs, total: data.meta.total, page: data.meta.page, limit: data.meta.limit };
}

// ---- news -----------------------------------------------------------------

/** The newsroom types live in `@/types/admin`; the API speaks the same shape,
 *  so there is one definition, not two that drift apart. */
export type { NewsItem, NewsStatus, Person, Reel, SocialLink, SocialPlatform } from "@/types/admin";

export interface NewsInput {
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  coverImageUrl: string;
  coverImageAlt?: string;
  coverVideoUrl?: string;
  mediaDestinationId?: string;
  makeReel?: boolean;
  postToYouTube?: boolean;
  categorySlug: string;
  topic?: string;
  /** More categories the story appears in, each with an optional topic. */
  placements?: Placement[];
  type: "article" | "video" | "photo";
  tags: string[];
  isBreaking: boolean;
  isFeatured: boolean;
  scheduledFor?: string;
  /** Empty means "no one in particular" — the whole desk is notified. */
  reviewerIds?: string[];
  socialLinks?: { platform: string; url: string; label?: string }[];
  seo: { metaTitle?: string; metaDescription?: string; keywords?: string };
}

export interface Reviewer {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  desk?: string;
  avatarUrl?: string;
}

/** Everyone who is allowed to review a story — the picker in the editor. */
export async function listReviewers(): Promise<Reviewer[]> {
  const data = await apiFetch<{ reviewers: Reviewer[] }>("/news/reviewers");
  return data.reviewers ?? [];
}

/** One person's desk record, counted from the stories themselves. */
export interface ReviewActivity {
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl?: string;
  approved: number;
  rejected: number;
  changesRequested: number;
  scheduled: number;
  archived: number;
  comments: number;
  /** Stories sitting in their queue right now. */
  pending: number;
  /** Stories they filed themselves. */
  authored: number;
  /** Every decision added up. */
  total: number;
}

export type ReviewTab = "pending" | "mine" | "changes" | "completed" | "rejected" | "all";

export interface ReviewQueue {
  items: NewsItem[];
  counts: Record<ReviewTab, number>;
  total: number;
}

/** One call backs the whole review screen: the tab asked for, plus the number
 *  behind every other tab. */
export async function listReviewQueue(params: {
  tab: ReviewTab;
  search?: string;
  decidedBy?: string;
  page?: number;
  limit?: number;
} ): Promise<ReviewQueue> {
  // "mine" is the pending list narrowed to the signed-in reviewer.
  const { tab, ...rest } = params;
  const data = await apiFetch<{
    news: NewsItem[];
    counts: Record<ReviewTab, number>;
    meta: { total: number };
  }>(
    `/news/review-queue${toQuery({
      ...rest,
      tab: tab === "mine" ? "pending" : tab,
      mine: tab === "mine" ? "true" : undefined,
    })}`,
  );
  return { items: data.news ?? [], counts: data.counts, total: data.meta.total };
}

export async function listReviewActivity(): Promise<ReviewActivity[]> {
  const data = await apiFetch<{ activity: ReviewActivity[] }>("/news/review-activity");
  return data.activity ?? [];
}

export interface ListNewsParams {
  search?: string;
  status?: NewsStatus | "";
  category?: string;
  type?: string;
  author?: string;
  page?: number;
  limit?: number;
  /** Also return how many stories each status has under the other filters. */
  counts?: boolean;
}

export async function listNews(
  params: ListNewsParams = {},
): Promise<Paged<NewsItem> & { counts?: Record<string, number> }> {
  const { counts, ...rest } = params;
  const data = await apiFetch<{
    news: NewsItem[];
    meta: { total: number; page: number; limit: number };
    counts?: Record<string, number>;
  }>(`/news${toQuery({ ...rest, counts: counts ? 1 : undefined })}`);
  return {
    items: data.news ?? [],
    total: data.meta.total,
    page: data.meta.page,
    limit: data.meta.limit,
    counts: data.counts,
  };
}

export async function getNews(id: string): Promise<NewsItem> {
  const data = await apiFetch<{ news: NewsItem }>(`/news/${id}`);
  return data.news;
}

/** What the save did with media pasted from elsewhere. */
export interface MediaReport {
  Moved: number;
  Skipped: number;
  Errors: string[];
}

export interface SavedNews {
  news: NewsItem;
  media?: MediaReport;
}

export async function createNews(input: NewsInput): Promise<SavedNews> {
  return apiFetch<SavedNews>("/news", { method: "POST", body: input });
}

export async function updateNews(id: string, input: NewsInput): Promise<SavedNews> {
  return apiFetch<SavedNews>(`/news/${id}`, { method: "PATCH", body: input });
}

/** The whole editorial workflow: submit, publish, reject, ask for changes. */
export async function changeNewsStatus(id: string, status: NewsStatus, note?: string): Promise<NewsItem> {
  const data = await apiFetch<{ news: NewsItem }>(`/news/${id}/status`, {
    method: "POST",
    body: { status, note: note ?? "" },
  });
  return data.news;
}

export async function addNewsComment(id: string, body: string): Promise<NewsItem> {
  const data = await apiFetch<{ news: NewsItem }>(`/news/${id}/comments`, { method: "POST", body: { body } });
  return data.news;
}

/** An admin deletes; a reporter's call files a request instead. */
export async function deleteNews(id: string, reason?: string) {
  return apiFetch<{ message?: string; news?: NewsItem }>(`/news/${id}`, {
    method: "DELETE",
    body: { reason: reason ?? "" },
  });
}

export async function listDeleteRequests(): Promise<NewsItem[]> {
  const data = await apiFetch<{ requests: NewsItem[] }>("/news/delete-requests");
  return data.requests ?? [];
}

export async function resolveDeleteRequest(id: string, approve: boolean) {
  return apiFetch<{ message?: string; news?: NewsItem }>(`/news/${id}/delete-request`, {
    method: "POST",
    body: { approve },
  });
}

export interface NewsStats {
  counts: Partial<Record<NewsStatus, number>>;
  totalViews: number;
  viewsByCategory: { category: string; views: number }[];
  activeUsers: number;
  reporters: number;
  /** Last 14 days, real. Views are counted from the day tracking started;
   *  the story count is reconstructed from the stories themselves. */
  traffic: TrafficPoint[];
  /** The first day views were recorded — empty if none yet. */
  trafficSince: string;
}

export interface TrafficPoint {
  date: string;
  views: number;
  stories: number;
}

export async function getNewsStats(): Promise<NewsStats> {
  return apiFetch<NewsStats>("/news/stats");
}

// ---- analytics ------------------------------------------------------------

export interface AnalyticsTotals {
  pageViews: number;
  /** Story opens. */
  views: number;
  /** Browsers seen on a day, summed over the days. */
  visitors: number;
  newVisitors: number;
  stories: number;
}

export interface AnalyticsPoint extends AnalyticsTotals {
  /** YYYY-MM-DD, or YYYY-MM when granularity is "month". */
  period: string;
}

export interface NamedCount {
  key: string;
  label?: string;
  count: number;
}

export interface TopStory {
  id: string;
  title: string;
  category: string;
  slug: string;
  publishedAt?: string;
  views: number;
}

export interface Analytics {
  from: string;
  to: string;
  granularity: "day" | "month";
  totals: AnalyticsTotals;
  previous: AnalyticsTotals;
  series: AnalyticsPoint[];
  devices: NamedCount[];
  sources: NamedCount[];
  categories: NamedCount[];
  /** 24 entries, IST hour 0–23. */
  hours: number[];
  topStories: TopStory[];
  /** First day story views were counted. */
  trackingSince: string;
  /** First day page views, visitors, devices and sources were counted. */
  detailedSince: string;
}

export async function getAnalytics(from: string, to: string): Promise<Analytics> {
  const query = new URLSearchParams({ from, to });
  return apiFetch<Analytics>(`/analytics?${query.toString()}`);
}

export async function getMostRead(): Promise<TopStory[]> {
  const data = await apiFetch<{ items: TopStory[] }>("/analytics/most-read");
  return data.items;
}

// ---- categories -----------------------------------------------------------

export interface AdminCategory {
  id: string;
  slug: string;
  name: string;
  nameEn: string;
  color: string;
  /** Custom logo: a pasted link, or a small uploaded image as a data URL. */
  iconUrl?: string;
  order: number;
  isNew: boolean;
  visible: boolean;
}

export async function listCategories(): Promise<AdminCategory[]> {
  const data = await apiFetch<{ categories: AdminCategory[] }>("/categories");
  return data.categories ?? [];
}

export async function createCategory(input: Omit<AdminCategory, "id" | "order"> & { order?: number }) {
  const data = await apiFetch<{ category: AdminCategory }>("/categories", { method: "POST", body: input });
  return data.category;
}

export async function updateCategory(id: string, input: Partial<Omit<AdminCategory, "id" | "slug">>) {
  const data = await apiFetch<{ category: AdminCategory }>(`/categories/${id}`, { method: "PATCH", body: input });
  return data.category;
}

export async function deleteCategory(id: string) {
  return apiFetch<{ message: string }>(`/categories/${id}`, { method: "DELETE" });
}

export async function reorderCategories(ids: string[]): Promise<AdminCategory[]> {
  const data = await apiFetch<{ categories: AdminCategory[] }>("/categories/reorder", {
    method: "POST",
    body: { ids },
  });
  return data.categories ?? [];
}

// ---- topics (the sub-sections inside a category) --------------------------

/** One more category a story is filed in, and the topic inside it. */
export interface Placement {
  categorySlug: string;
  topic?: string;
}

export interface AdminTopic {
  id: string;
  categorySlug: string;
  /** The topic this one sits under; empty/absent = directly under the category. */
  parentSlug?: string;
  slug: string;
  name: string;
  nameEn: string;
  badge?: string;
  color: string;
  iconUrl?: string;
  order: number;
  visible: boolean;
}

/** Topics plus how many stories sit behind each one, in a single call. */
export async function listTopics(
  category?: string,
): Promise<{ topics: AdminTopic[]; counts: Record<string, number> }> {
  const data = await apiFetch<{ topics: AdminTopic[]; counts?: Record<string, number> }>(
    `/topics${toQuery({ category })}`,
  );
  return { topics: data.topics ?? [], counts: data.counts ?? {} };
}

export async function createTopic(input: Omit<AdminTopic, "id" | "order"> & { order?: number }) {
  const data = await apiFetch<{ topic: AdminTopic }>("/topics", { method: "POST", body: input });
  return data.topic;
}

export async function updateTopic(id: string, input: Partial<Omit<AdminTopic, "id" | "slug" | "categorySlug">>) {
  // parentSlug "" means "move to the top level", so it is sent even when empty.
  const data = await apiFetch<{ topic: AdminTopic }>(`/topics/${id}`, { method: "PATCH", body: input });
  return data.topic;
}

export async function deleteTopic(id: string) {
  return apiFetch<{ message: string }>(`/topics/${id}`, { method: "DELETE" });
}

export async function reorderTopics(category: string, ids: string[]): Promise<AdminTopic[]> {
  const data = await apiFetch<{ topics: AdminTopic[] }>("/topics/reorder", {
    method: "POST",
    body: { category, ids },
  });
  return data.topics ?? [];
}

// ---- site configuration ---------------------------------------------------

export async function getSiteConfig<T>(): Promise<{ config: T; updatedAt?: string; updatedBy?: string }> {
  return apiFetch<{ config: T; updatedAt?: string; updatedBy?: string }>("/config");
}

export async function saveSiteConfig<T>(config: T): Promise<{ config: T; updatedAt: string }> {
  return apiFetch<{ config: T; updatedAt: string }>("/config", { method: "PUT", body: { config } });
}

export async function resetSiteConfig<T>(): Promise<{ config: T }> {
  return apiFetch<{ config: T }>("/config/reset", { method: "POST" });
}

// ---- email (SMTP) ---------------------------------------------------------

export interface NotifySettings {
  userInvited: boolean;
  passwordReset: boolean;
  storySubmitted: boolean;
  storyPublished: boolean;
  storyChanges: boolean;
  storyRejected: boolean;
  deleteRequest: boolean;
  accountStatus: boolean;
}

export interface SmtpSettings {
  enabled: boolean;
  host: string;
  port: number;
  username: string;
  /** Write-only: the API never returns the stored password. */
  password?: string;
  encryption: "none" | "starttls" | "tls";
  fromName: string;
  fromEmail: string;
  replyTo?: string;
  portalUrl: string;
  notify: NotifySettings;
  hasPassword?: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export async function getSmtpSettings(): Promise<SmtpSettings> {
  const data = await apiFetch<{ smtp: SmtpSettings }>("/settings/smtp");
  return data.smtp;
}

/** The exact fields the API accepts. Read-only extras a GET sends back
 *  (`hasPassword`, `updatedAt`, `updatedBy`) are dropped — the API rejects
 *  unknown fields. An empty password means "keep the stored one". */
function smtpBody(settings: SmtpSettings) {
  return {
    enabled: settings.enabled,
    host: settings.host ?? "",
    port: settings.port,
    username: settings.username ?? "",
    password: settings.password ?? "",
    encryption: settings.encryption,
    fromName: settings.fromName ?? "",
    fromEmail: settings.fromEmail ?? "",
    replyTo: settings.replyTo ?? "",
    portalUrl: settings.portalUrl ?? "",
    notify: settings.notify,
  };
}

export async function saveSmtpSettings(settings: SmtpSettings): Promise<SmtpSettings> {
  const data = await apiFetch<{ smtp: SmtpSettings }>("/settings/smtp", {
    method: "PUT",
    body: smtpBody(settings),
  });
  return data.smtp;
}

/** Sends one email with the settings as typed, before they are saved. */
export async function sendTestEmail(settings: SmtpSettings, to: string) {
  return apiFetch<{ message: string }>("/settings/smtp/test", {
    method: "POST",
    body: { ...smtpBody(settings), to },
  });
}

// ---- social publishing ----------------------------------------------------

export interface YouTubeSettings {
  enabled: boolean;
  clientId: string;
  /** Write-only; the API returns only the flags below. */
  clientSecret?: string;
  channelTitle?: string;
  connectedAt?: string;
  privacy: "public" | "unlisted" | "private";
  categoryId: string;
  tags: string[];
  madeForKids: boolean;
  descriptionSuffix: string;
  postAutomatically: boolean;
  hasSecret?: boolean;
  hasConnected?: boolean;
}

export interface SocialSettings {
  youtube: YouTubeSettings;
}

export async function getSocialSettings(): Promise<{
  social: SocialSettings;
  redirectUri: string;
}> {
  return apiFetch<{ social: SocialSettings; redirectUri: string }>("/settings/social");
}

export async function saveSocialSettings(settings: SocialSettings): Promise<SocialSettings> {
  const { youtube } = settings;
  const data = await apiFetch<{ social: SocialSettings }>("/settings/social", {
    method: "PUT",
    // Spelled out: the API rejects unknown fields, and what the page holds
    // carries read-only extras like hasSecret.
    body: {
      youtube: {
        enabled: youtube.enabled,
        clientId: youtube.clientId ?? "",
        clientSecret: youtube.clientSecret ?? "",
        privacy: youtube.privacy,
        categoryId: youtube.categoryId ?? "",
        tags: youtube.tags ?? [],
        madeForKids: youtube.madeForKids,
        descriptionSuffix: youtube.descriptionSuffix ?? "",
        postAutomatically: youtube.postAutomatically,
      },
    },
  });
  return data.social;
}

/** Returns the Google consent link to open. */
export async function connectYouTube(): Promise<string> {
  const data = await apiFetch<{ url: string }>("/settings/social/youtube/connect", {
    method: "POST",
    body: {},
  });
  return data.url;
}

export async function completeYouTube(code: string): Promise<SocialSettings> {
  const data = await apiFetch<{ social: SocialSettings }>("/settings/social/youtube/complete", {
    method: "POST",
    body: { code },
  });
  return data.social;
}

export async function disconnectYouTube(): Promise<SocialSettings> {
  const data = await apiFetch<{ social: SocialSettings }>("/settings/social/youtube/disconnect", {
    method: "POST",
    body: {},
  });
  return data.social;
}

// ---- media library and file storage ---------------------------------------

export type AssetKind = "portal" | "news";

export interface MediaAsset {
  id: string;
  kind: AssetKind;
  name: string;
  url: string;
  publicId?: string;
  destinationId?: string;
  provider: "none" | "cloudinary" | "s3" | "r2";
  mimeType: string;
  bytes: number;
  width?: number;
  height?: number;
  uploadedByName: string;
  createdAt: string;
}

export interface MediaUsage {
  [kind: string]: { files: number; bytes: number };
}

export async function listMedia(params: { kind?: AssetKind; search?: string; type?: string; limit?: number } = {}) {
  const data = await apiFetch<{
    assets: MediaAsset[];
    usage: MediaUsage;
    meta: { total: number; page: number; limit: number };
  }>(`/media${toQuery({ ...params })}`);
  return { items: data.assets ?? [], usage: data.usage ?? {}, total: data.meta.total };
}

/** Uploads one file. `kind` decides which storage profile it lands in:
 *  "portal" for logos and icons, "news" for story photos and video. */
export type { UploadProgress };

export async function uploadMedia(
  file: File,
  kind: AssetKind = "portal",
  /** "avatar" asks the server for the tighter 1 MB profile-photo limit. */
  purpose?: "avatar",
  /** Which news destination to store in; empty uses the default. */
  destination?: string,
  /** Called as the upload goes; see `useUploader`. */
  onProgress?: (progress: UploadProgress) => void,
): Promise<MediaAsset> {
  const form = new FormData();
  form.append("file", file);
  form.append("kind", kind);
  if (purpose) form.append("purpose", purpose);
  if (destination) form.append("destination", destination);
  const data = await apiUpload<{ asset: MediaAsset }>("/media", form, onProgress);
  return data.asset;
}

/** Asks the server for a URL slug built from the headline.
 *
 *  The server does this, not the browser: it translates the headline to
 *  English first, so a story filed in Hindi gets a readable URL instead of
 *  percent-encoded Devanagari, and it adds the unique id the slug carries. */
export async function suggestSlug(title: string): Promise<string> {
  const { slug } = await apiFetch<{ slug: string }>("/news/slug", {
    method: "POST",
    body: { title },
  });
  return slug;
}

export async function deleteMedia(id: string) {
  return apiFetch<{ message: string }>(`/media/${id}`, { method: "DELETE" });
}

export interface StorageProfile {
  /** "r2" is Cloudflare R2 (public URL required). "s3" is any other
   *  S3-compatible store — Ceph/OpenStack, MinIO, B2, Wasabi, AWS — where the
   *  public URL is optional: left empty, files are served through the site. */
  provider: "none" | "cloudinary" | "s3" | "r2";
  folder: string;
  cloudName: string;
  bucket?: string;
  endpoint?: string;
  region?: string;
  /** Where readers load files from — on R2 a different host to the endpoint. */
  publicBaseUrl?: string;
  apiKey: string;
  /** Write-only: the API never returns the stored secret. */
  apiSecret?: string;
  maxUploadMb: number;
  hasSecret?: boolean;
}

/** One place news media can go. There can be several; the reporter picks. */
export interface NewsDestination extends StorageProfile {
  id: string;
  label: string;
  default: boolean;
}

export interface StorageSettings {
  portal: StorageProfile;
  news: NewsDestination[];
}

export async function getStorageSettings(): Promise<{ storage: StorageSettings; usage: MediaUsage }> {
  return apiFetch<{ storage: StorageSettings; usage: MediaUsage }>("/settings/storage");
}

/** The exact fields the API accepts for a profile.
 *
 *  Spelled out rather than spread: the API rejects unknown fields, and what we
 *  hold in state carries read-only extras like `hasSecret` that came back from
 *  a GET. An empty `apiSecret` means "keep the one already stored". */
function storageProfileBody(profile: StorageProfile) {
  return {
    provider: profile.provider,
    folder: profile.folder ?? "",
    cloudName: profile.cloudName ?? "",
    bucket: profile.bucket ?? "",
    endpoint: profile.endpoint ?? "",
    region: profile.region ?? "",
    publicBaseUrl: profile.publicBaseUrl ?? "",
    apiKey: profile.apiKey ?? "",
    apiSecret: profile.apiSecret ?? "",
    maxUploadMb: profile.maxUploadMb,
  };
}

export async function saveStorageSettings(settings: StorageSettings): Promise<StorageSettings> {
  const data = await apiFetch<{ storage: StorageSettings }>("/settings/storage", {
    method: "PUT",
    body: {
      portal: storageProfileBody(settings.portal),
      news: settings.news.map((destination) => ({
        id: destination.id,
        label: destination.label,
        default: destination.default,
        ...storageProfileBody(destination),
      })),
    },
  });
  return data.storage;
}

/** Verifies one profile's credentials without uploading anything. */
export async function testStorage(
  kind: AssetKind,
  profile: StorageProfile,
  destinationId?: string,
) {
  return apiFetch<{ message: string }>("/settings/storage/test", {
    method: "POST",
    body: { kind, destinationId: destinationId ?? "", ...storageProfileBody(profile) },
  });
}
