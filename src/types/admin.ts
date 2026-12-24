/** Newsroom roles. The whole portal's visibility and actions derive from these. */
export type UserRole = "administrator" | "admin" | "reporter";

export type UserStatus = "active" | "invited" | "suspended";

/** Postal address on a newsroom profile. */
export interface UserAddress {
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  pincode?: string;
  country?: string;
}

/** Government ID numbers. The list endpoint returns these masked; the detail
 *  endpoint returns the real values to an administrator or to the person. */
export interface UserIdentity {
  aadhaar?: string;
  pan?: string;
  passport?: string;
}

export interface UserEmergencyContact {
  name?: string;
  relation?: string;
  phone?: string;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  avatarUrl?: string;
  /** Beat / desk the person writes for, e.g. "खेल". */
  desk?: string;
  phone?: string;
  joinedAt: string;
  /** Absent until the person signs in for the first time. */
  lastActiveAt?: string;
  storiesCount: number;

  // Everything below is optional — only name, email and role are required.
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
  /** True when the ID numbers above are masked rather than the real values. */
  identityMasked?: boolean;
}

/** Editorial workflow. A reporter can only push a story up to `in_review`;
 *  moving it to `scheduled`/`published` is an admin action. */
export type NewsStatus =
  | "draft"
  | "in_review"
  | "changes_requested"
  | "scheduled"
  | "published"
  | "rejected"
  | "archived";

export type NewsType = "article" | "video" | "photo";

export interface ReviewComment {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  body: string;
  createdAt: string;
  resolved?: boolean;
}

export interface StatusEvent {
  id: string;
  status: NewsStatus;
  /** Absent on events recorded before actions were attributed to an account. */
  byId?: string;
  byName: string;
  byRole: UserRole;
  at: string;
  note?: string;
}

/** The 9:16 cut, made on the server after the story is saved. */
export interface Reel {
  status?: "" | "queued" | "working" | "ready" | "failed";
  videoUrl?: string;
  posterUrl?: string;
  sourceUrl?: string;
  error?: string;
  updatedAt?: string;
}

/** What happened to a story on YouTube. */
export interface YouTubePost {
  status?: "" | "queued" | "working" | "posted" | "failed" | "skipped";
  videoId?: string;
  url?: string;
  error?: string;
  /** The story's own video this upload stands for. */
  clip?: string;
  postedAt?: string;
}

/** A named account referenced from a story. */
export interface Person {
  id: string;
  name: string;
  role?: UserRole;
}

/** A link to this story on a social platform, entered by the newsroom. */
export interface SocialLink {
  platform: SocialPlatform;
  url: string;
  label?: string;
}

export type SocialPlatform =
  | "facebook"
  | "x"
  | "instagram"
  | "youtube"
  | "whatsapp"
  | "telegram"
  | "linkedin"
  | "threads"
  | "koo"
  | "sharechat"
  | "other";

export interface NewsItem {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  coverImageUrl: string;
  /** The cover, when the story leads with a clip instead of a photo. One
   *  story has one video, and this is it: the reel is cut from here. */
  coverVideoUrl?: string;
  /** Which news bucket this story's media went into. */
  mediaDestinationId?: string;
  /** Whether the newsroom wants a 9:16 cut of this story's video. */
  makeReel?: boolean;
  reel?: Reel;
  /** One reel per video inside the story body, in order. */
  bodyReels?: Reel[];
  /** Whether this story should go out on YouTube when published. */
  postToYouTube?: boolean;
  youtube?: YouTubePost;
  /** One upload per video inside the story body, in order. */
  youtubeBody?: YouTubePost[];
  categorySlug: string;
  topic?: string;
  placements?: { categorySlug: string; topic?: string }[];
  type: NewsType;
  status: NewsStatus;
  authorId: string;
  authorName: string;
  /** Who the story is addressed to. Any admin may still act on it. */
  reviewers?: Person[];
  /** Who actually signed off — being asked is not the same as having done it. */
  reviewedBy?: Person;
  reviewedAt?: string;
  /** Whoever actually pressed publish. */
  publishedByName?: string;
  socialLinks?: SocialLink[];
  tags: string[];
  isBreaking: boolean;
  isFeatured: boolean;
  scheduledFor?: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
  views: number;
  /** Set when a reporter asks for their own story to be removed. */
  deleteRequested?: boolean;
  deleteReason?: string;
  comments: ReviewComment[];
  history: StatusEvent[];
  seo: { metaTitle?: string; metaDescription?: string; keywords?: string };
}

export type AuditSeverity = "info" | "warning" | "critical";

export interface AuditLog {
  id: string;
  at: string;
  actorName: string;
  actorRole: UserRole;
  /** Machine-ish verb, e.g. "news.published" — grouped in the UI by prefix. */
  action: string;
  description: string;
  target: string;
  ip: string;
  severity: AuditSeverity;
}

export interface DeletionRequest {
  id: string;
  newsId: string;
  newsTitle: string;
  requestedByName: string;
  requestedByRole: UserRole;
  reason: string;
  requestedAt: string;
  status: "pending" | "approved" | "rejected";
  decidedByName?: string;
  decidedAt?: string;
}

export interface MediaItem {
  id: string;
  name: string;
  url: string;
  type: "image" | "video";
  sizeLabel: string;
  dimensions: string;
  uploadedByName: string;
  uploadedAt: string;
  usedInCount: number;
}
