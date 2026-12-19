import type { AdapterContext, ChannelAdapter, PlatformDescriptor, PublishRequest, PublishResult } from "../types.js";
import { formatShortSocialBody } from "../validator.js";

const DESCRIPTOR: PlatformDescriptor = {
  id: "mastodon",
  name: "Mastodon",
  category: "social",
  execution: "local_or_cloud",
  maxChars: 500,
  requiresTitle: false,
  envVars: ["MASTODON_INSTANCE_URL", "MASTODON_ACCESS_TOKEN"],
  notes: "Create an application token with write:statuses scope in Preferences -> Development.",
};

export class MastodonAdapter implements ChannelAdapter {
  readonly descriptor = DESCRIPTOR;

  isConfigured(env: Record<string, string | undefined>): boolean {
    return Boolean(env.MASTODON_INSTANCE_URL?.trim() && env.MASTODON_ACCESS_TOKEN?.trim());
  }

  async publish(req: PublishRequest, ctx: AdapterContext): Promise<PublishResult> {
    const instance = ctx.env.MASTODON_INSTANCE_URL?.trim().replace(/\/+$/, "");
    const token = ctx.env.MASTODON_ACCESS_TOKEN?.trim();
    if (!instance || !token) {
      return {
        platform: "mastodon",
        mode: "local",
        ok: false,
        status: "error",
        error: "Missing MASTODON_INSTANCE_URL or MASTODON_ACCESS_TOKEN",
        hint: DESCRIPTOR.notes,
      };
    }

    const res = await ctx.fetchImpl(`${instance}/api/v1/statuses`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        status: formatShortSocialBody(req, 500),
        visibility: req.draft ? "direct" : "public",
      }),
    });

    if (!res.ok) {
      const text = (await res.text()).slice(0, 300);
      return {
        platform: "mastodon",
        mode: "local",
        ok: false,
        status: "error",
        error: `Mastodon HTTP ${res.status}: ${text}`,
      };
    }

    const data = (await res.json()) as { id?: string; url?: string };
    return {
      platform: "mastodon",
      mode: "local",
      ok: true,
      id: data.id,
      url: data.url,
      status: req.draft ? "draft" : "published",
    };
  }
}
