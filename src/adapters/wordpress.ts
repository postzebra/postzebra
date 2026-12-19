import type { AdapterContext, ChannelAdapter, PlatformDescriptor, PublishRequest, PublishResult } from "../types.js";
import { basicMarkdownToHtml } from "../validator.js";

const DESCRIPTOR: PlatformDescriptor = {
  id: "wordpress",
  name: "WordPress",
  category: "blog_cms",
  execution: "local_or_cloud",
  requiresTitle: true,
  envVars: ["WORDPRESS_SITE_URL", "WORDPRESS_USERNAME", "WORDPRESS_APP_PASSWORD"],
  notes: "Create an Application Password under WordPress Users -> Profile -> Application Passwords.",
};

export class WordPressAdapter implements ChannelAdapter {
  readonly descriptor = DESCRIPTOR;

  isConfigured(env: Record<string, string | undefined>): boolean {
    return Boolean(
      env.WORDPRESS_SITE_URL?.trim() &&
        env.WORDPRESS_USERNAME?.trim() &&
        env.WORDPRESS_APP_PASSWORD?.trim()
    );
  }

  async publish(req: PublishRequest, ctx: AdapterContext): Promise<PublishResult> {
    const siteUrl = ctx.env.WORDPRESS_SITE_URL?.trim().replace(/\/+$/, "");
    const username = ctx.env.WORDPRESS_USERNAME?.trim();
    const appPassword = ctx.env.WORDPRESS_APP_PASSWORD?.trim();
    if (!siteUrl || !username || !appPassword) {
      return {
        platform: "wordpress",
        mode: "local",
        ok: false,
        status: "error",
        error: "Missing WORDPRESS_SITE_URL, WORDPRESS_USERNAME, or WORDPRESS_APP_PASSWORD",
        hint: DESCRIPTOR.notes,
      };
    }

    const basicAuth = Buffer.from(`${username}:${appPassword}`, "utf8").toString("base64");
    const res = await ctx.fetchImpl(`${siteUrl}/wp-json/wp/v2/posts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${basicAuth}`,
      },
      body: JSON.stringify({
        title: (req.title ?? "").trim(),
        content: basicMarkdownToHtml(req.body),
        status: req.draft ? "draft" : "publish",
      }),
    });

    if (!res.ok) {
      const text = (await res.text()).slice(0, 300);
      return {
        platform: "wordpress",
        mode: "local",
        ok: false,
        status: "error",
        error: `WordPress HTTP ${res.status}: ${text}`,
      };
    }

    const data = (await res.json()) as { id?: number | string; link?: string };
    return {
      platform: "wordpress",
      mode: "local",
      ok: true,
      id: data.id !== undefined ? String(data.id) : undefined,
      url: data.link,
      status: req.draft ? "draft" : "published",
    };
  }
}
