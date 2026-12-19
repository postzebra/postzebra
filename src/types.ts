export type LocalPlatformId =
  | "devto"
  | "hashnode"
  | "ghost"
  | "wordpress"
  | "bluesky"
  | "mastodon"
  | "discord"
  | "telegram"
  | "github_pr";

export type CloudOnlyPlatformId =
  | "x"
  | "linkedin"
  | "threads"
  | "instagram"
  | "facebook"
  | "pinterest"
  | "reddit"
  | "youtube"
  | "vimeo"
  | "shopify"
  | "webflow"
  | "hubspot"
  | "tumblr"
  | "medium"
  | "substack"
  | "spotify_podcast"
  | "apple_podcast";

export type PlatformId = LocalPlatformId | CloudOnlyPlatformId;

export type PlatformCategory = "social" | "blog_cms" | "community" | "video" | "podcast";

export interface PublishRequest {
  title?: string;
  body: string;
  tags?: string[];
  canonicalUrl?: string;
  draft?: boolean;
  scheduledAt?: string;
  filePath?: string;
  branchPrefix?: string;
  dryRun?: boolean;
}

export interface PublishResult {
  platform: PlatformId;
  mode: "local" | "cloud" | "dry_run";
  ok: boolean;
  id?: string;
  url?: string;
  status: "published" | "draft" | "queued" | "dry_run" | "error";
  error?: string;
  hint?: string;
}

export interface ValidationIssue {
  platform: PlatformId;
  severity: "error" | "warning";
  code: string;
  message: string;
}

export interface PlatformDescriptor {
  id: PlatformId;
  name: string;
  category: PlatformCategory;
  execution: "local_or_cloud" | "cloud_oauth";
  maxChars?: number;
  requiresTitle: boolean;
  envVars: string[];
  notes: string;
}

export interface AdapterContext {
  env: Record<string, string | undefined>;
  fetchImpl: typeof fetch;
}

export interface ChannelAdapter {
  readonly descriptor: PlatformDescriptor;
  isConfigured(env: Record<string, string | undefined>): boolean;
  publish(req: PublishRequest, ctx: AdapterContext): Promise<PublishResult>;
}

export interface PostZebraConfig {
  cloudToken?: string;
  cloudApiUrl?: string;
  cloudMcpUrl?: string;
  defaultChannels?: PlatformId[];
  envOverrides?: Record<string, string>;
}
