import type { AdapterContext, ChannelAdapter, PlatformDescriptor, PublishRequest, PublishResult } from "../types.js";
import { normalizeTags } from "../validator.js";

const DESCRIPTOR: PlatformDescriptor = {
  id: "devto",
  name: "Dev.to",
  category: "blog_cms",
  execution: "local_or_cloud",
  requiresTitle: true,
  envVars: ["DEVTO_API_KEY"],
  notes: "Create an API key in Dev.to Settings -> Extensions -> DEV Community API Keys.",
};

export class DevtoAdapter implements ChannelAdapter {
  readonly descriptor = DESCRIPTOR;

  isConfigured(env: Record<string, string | undefined>): boolean {
    return Boolean(env.DEVTO_API_KEY?.trim());
  }

  async publish(req: PublishRequest, ctx: AdapterContext): Promise<PublishResult> {
    const apiKey = ctx.env.DEVTO_API_KEY?.trim();
    if (!apiKey) {
      return {
        platform: "devto",
        mode: "local",
        ok: false,
        status: "error",
        error: "Missing DEVTO_API_KEY",
        hint: DESCRIPTOR.notes,
      };
    }

    const payload = {
      article: {
        title: (req.title ?? "").trim(),
        body_markdown: req.body,
        published: !req.draft,
        tags: normalizeTags(req.tags).slice(0, 4),
        ...(req.canonicalUrl ? { canonical_url: req.canonicalUrl } : {}),
      },
    };

    const res = await ctx.fetchImpl("https://dev.to/api/articles", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": apiKey,
        "User-Agent": "postzebra/0.1.0",
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const text = (await res.text()).slice(0, 300);
      return {
        platform: "devto",
        mode: "local",
        ok: false,
        status: "error",
        error: `Dev.to HTTP ${res.status}: ${text}`,
      };
    }

    const data = (await res.json()) as { id?: number | string; url?: string };
    return {
      platform: "devto",
      mode: "local",
      ok: true,
      id: data.id !== undefined ? String(data.id) : undefined,
      url: data.url,
      status: req.draft ? "draft" : "published",
    };
  }
}
