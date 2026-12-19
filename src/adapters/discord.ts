import type { AdapterContext, ChannelAdapter, PlatformDescriptor, PublishRequest, PublishResult } from "../types.js";
import { formatShortSocialBody } from "../validator.js";

const DESCRIPTOR: PlatformDescriptor = {
  id: "discord",
  name: "Discord Webhook",
  category: "community",
  execution: "local_or_cloud",
  maxChars: 2000,
  requiresTitle: false,
  envVars: ["DISCORD_WEBHOOK_URL"],
  notes: "Create an Incoming Webhook under Discord Channel Settings -> Integrations -> Webhooks.",
};

export class DiscordAdapter implements ChannelAdapter {
  readonly descriptor = DESCRIPTOR;

  isConfigured(env: Record<string, string | undefined>): boolean {
    return Boolean(env.DISCORD_WEBHOOK_URL?.trim());
  }

  async publish(req: PublishRequest, ctx: AdapterContext): Promise<PublishResult> {
    const webhookUrl = ctx.env.DISCORD_WEBHOOK_URL?.trim();
    if (!webhookUrl) {
      return {
        platform: "discord",
        mode: "local",
        ok: false,
        status: "error",
        error: "Missing DISCORD_WEBHOOK_URL",
        hint: DESCRIPTOR.notes,
      };
    }

    const sep = webhookUrl.includes("?") ? "&" : "?";
    const urlWithWait = `${webhookUrl}${sep}wait=true`;
    const body: Record<string, unknown> = {
      content: formatShortSocialBody(req, 2000),
    };
    if (req.title && req.canonicalUrl) {
      body.embeds = [
        {
          title: req.title.trim().slice(0, 256),
          url: req.canonicalUrl,
          description: req.body.trim().slice(0, 400),
        },
      ];
    }

    const res = await ctx.fetchImpl(urlWithWait, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = (await res.text()).slice(0, 300);
      return {
        platform: "discord",
        mode: "local",
        ok: false,
        status: "error",
        error: `Discord HTTP ${res.status}: ${text}`,
      };
    }

    let id: string | undefined;
    try {
      const data = (await res.json()) as { id?: string };
      id = data.id;
    } catch {
      // 204 No Content fallback
    }
    return {
      platform: "discord",
      mode: "local",
      ok: true,
      id,
      status: "published",
    };
  }
}
