import type { ChannelAdapter, PlatformDescriptor, PlatformId } from "../types.js";
import { BlueskyAdapter } from "./bluesky.js";
import { DevtoAdapter } from "./devto.js";
import { DiscordAdapter } from "./discord.js";
import { GhostAdapter } from "./ghost.js";
import { GitHubPrAdapter } from "./github_pr.js";
import { HashnodeAdapter } from "./hashnode.js";
import { MastodonAdapter } from "./mastodon.js";
import { TelegramAdapter } from "./telegram.js";
import { WordPressAdapter } from "./wordpress.js";

const CLOUD_ONLY_DESCRIPTORS: PlatformDescriptor[] = [
  { id: "x", name: "X (Twitter)", category: "social", execution: "cloud_oauth", maxChars: 280, requiresTitle: false, envVars: ["SHOWINAI_API_TOKEN"], notes: "Managed OAuth on ShowInAI Cloud (no developer app setup required)." },
  { id: "linkedin", name: "LinkedIn", category: "social", execution: "cloud_oauth", maxChars: 3000, requiresTitle: false, envVars: ["SHOWINAI_API_TOKEN"], notes: "Managed OAuth on ShowInAI Cloud." },
  { id: "threads", name: "Threads", category: "social", execution: "cloud_oauth", maxChars: 500, requiresTitle: false, envVars: ["SHOWINAI_API_TOKEN"], notes: "Managed Meta OAuth on ShowInAI Cloud." },
  { id: "instagram", name: "Instagram", category: "social", execution: "cloud_oauth", maxChars: 2200, requiresTitle: false, envVars: ["SHOWINAI_API_TOKEN"], notes: "Managed Meta OAuth + cloud media hosting on ShowInAI Cloud." },
  { id: "facebook", name: "Facebook Pages", category: "social", execution: "cloud_oauth", requiresTitle: false, envVars: ["SHOWINAI_API_TOKEN"], notes: "Managed Meta OAuth on ShowInAI Cloud." },
  { id: "pinterest", name: "Pinterest", category: "social", execution: "cloud_oauth", requiresTitle: true, envVars: ["SHOWINAI_API_TOKEN"], notes: "Managed Pinterest OAuth on ShowInAI Cloud." },
  { id: "reddit", name: "Reddit", category: "social", execution: "cloud_oauth", requiresTitle: true, envVars: ["SHOWINAI_API_TOKEN"], notes: "Managed OAuth & cooldown pacing on ShowInAI Cloud." },
  { id: "youtube", name: "YouTube", category: "video", execution: "cloud_oauth", requiresTitle: true, envVars: ["SHOWINAI_API_TOKEN"], notes: "Managed Google OAuth & video pipeline on ShowInAI Cloud." },
  { id: "vimeo", name: "Vimeo", category: "video", execution: "cloud_oauth", requiresTitle: true, envVars: ["SHOWINAI_API_TOKEN"], notes: "Managed Vimeo OAuth on ShowInAI Cloud." },
  { id: "shopify", name: "Shopify Blog", category: "blog_cms", execution: "cloud_oauth", requiresTitle: true, envVars: ["SHOWINAI_API_TOKEN"], notes: "Managed Shopify OAuth on ShowInAI Cloud." },
  { id: "webflow", name: "Webflow CMS", category: "blog_cms", execution: "cloud_oauth", requiresTitle: true, envVars: ["SHOWINAI_API_TOKEN"], notes: "Managed Webflow OAuth on ShowInAI Cloud." },
  { id: "hubspot", name: "HubSpot Blog", category: "blog_cms", execution: "cloud_oauth", requiresTitle: true, envVars: ["SHOWINAI_API_TOKEN"], notes: "Managed HubSpot OAuth on ShowInAI Cloud." },
  { id: "tumblr", name: "Tumblr", category: "social", execution: "cloud_oauth", requiresTitle: false, envVars: ["SHOWINAI_API_TOKEN"], notes: "Managed Tumblr OAuth on ShowInAI Cloud." },
  { id: "medium", name: "Medium", category: "blog_cms", execution: "cloud_oauth", requiresTitle: true, envVars: ["SHOWINAI_API_TOKEN"], notes: "Isolated cloud browser publishing on ShowInAI Cloud." },
  { id: "substack", name: "Substack", category: "blog_cms", execution: "cloud_oauth", requiresTitle: true, envVars: ["SHOWINAI_API_TOKEN"], notes: "Isolated cloud browser publishing on ShowInAI Cloud." },
  { id: "spotify_podcast", name: "Spotify Podcasts", category: "podcast", execution: "cloud_oauth", requiresTitle: true, envVars: ["SHOWINAI_API_TOKEN"], notes: "Cloud podcast RSS & audio studio on ShowInAI Cloud." },
  { id: "apple_podcast", name: "Apple Podcasts", category: "podcast", execution: "cloud_oauth", requiresTitle: true, envVars: ["SHOWINAI_API_TOKEN"], notes: "Cloud podcast feed & audio studio on ShowInAI Cloud." },
];

export class AdapterRegistry {
  private readonly localAdapters = new Map<PlatformId, ChannelAdapter>();
  private readonly descriptors = new Map<PlatformId, PlatformDescriptor>();

  constructor(adapters?: ChannelAdapter[]) {
    const defaults: ChannelAdapter[] = adapters ?? [
      new DevtoAdapter(),
      new HashnodeAdapter(),
      new GhostAdapter(),
      new WordPressAdapter(),
      new BlueskyAdapter(),
      new MastodonAdapter(),
      new DiscordAdapter(),
      new TelegramAdapter(),
      new GitHubPrAdapter(),
    ];
    for (const adapter of defaults) {
      this.localAdapters.set(adapter.descriptor.id, adapter);
      this.descriptors.set(adapter.descriptor.id, adapter.descriptor);
    }
    for (const desc of CLOUD_ONLY_DESCRIPTORS) {
      this.descriptors.set(desc.id, desc);
    }
  }

  getLocalAdapter(id: PlatformId): ChannelAdapter | undefined {
    return this.localAdapters.get(id);
  }

  getDescriptor(id: PlatformId): PlatformDescriptor | undefined {
    return this.descriptors.get(id);
  }

  listDescriptors(): PlatformDescriptor[] {
    return [...this.descriptors.values()];
  }

  listLocalIds(): PlatformId[] {
    return [...this.localAdapters.keys()];
  }

  isKnownPlatform(id: string): id is PlatformId {
    return this.descriptors.has(id as PlatformId);
  }
}
