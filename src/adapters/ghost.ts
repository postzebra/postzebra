import crypto from "node:crypto";
import type { AdapterContext, ChannelAdapter, PlatformDescriptor, PublishRequest, PublishResult } from "../types.js";
import { basicMarkdownToHtml, normalizeTags } from "../validator.js";

const DESCRIPTOR: PlatformDescriptor = {
  id: "ghost",
  name: "Ghost CMS",
  category: "blog_cms",
  execution: "local_or_cloud",
  requiresTitle: true,
  envVars: ["GHOST_API_URL", "GHOST_ADMIN_API_KEY"],
  notes: "Create a Custom Integration in Ghost Admin and provide GHOST_API_URL plus GHOST_ADMIN_API_KEY (id:secret).",
};

function base64Url(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf.toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

export function signGhostAdminJwt(adminKey: string, nowSec = Math.floor(Date.now() / 1000)): string {
  const parts = adminKey.split(":");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new Error("GHOST_ADMIN_API_KEY must be formatted as '<id>:<hex_secret>'");
  }
  const [kid, hexSecret] = parts;
  const header = base64Url(JSON.stringify({ alg: "HS256", typ: "JWT", kid }));
  const payload = base64Url(JSON.stringify({ iat: nowSec, exp: nowSec + 300, aud: "/admin/" }));
  const signingInput = `${header}.${payload}`;
  const sig = crypto
    .createHmac("sha256", Buffer.from(hexSecret, "hex"))
    .update(signingInput)
    .digest();
  return `${signingInput}.${base64Url(sig)}`;
}

export class GhostAdapter implements ChannelAdapter {
  readonly descriptor = DESCRIPTOR;

  isConfigured(env: Record<string, string | undefined>): boolean {
    return Boolean(env.GHOST_API_URL?.trim() && env.GHOST_ADMIN_API_KEY?.trim());
  }

  async publish(req: PublishRequest, ctx: AdapterContext): Promise<PublishResult> {
    const baseUrl = ctx.env.GHOST_API_URL?.trim().replace(/\/+$/, "");
    const adminKey = ctx.env.GHOST_ADMIN_API_KEY?.trim();
    if (!baseUrl || !adminKey) {
      return {
        platform: "ghost",
        mode: "local",
        ok: false,
        status: "error",
        error: "Missing GHOST_API_URL or GHOST_ADMIN_API_KEY",
        hint: DESCRIPTOR.notes,
      };
    }

    let jwt: string;
    try {
      jwt = signGhostAdminJwt(adminKey);
    } catch (err) {
      return {
        platform: "ghost",
        mode: "local",
        ok: false,
        status: "error",
        error: err instanceof Error ? err.message : String(err),
      };
    }

    const postBody: Record<string, unknown> = {
      title: (req.title ?? "").trim(),
      html: basicMarkdownToHtml(req.body),
      status: req.draft ? "draft" : "published",
      tags: normalizeTags(req.tags).map((name) => ({ name })),
    };
    if (req.canonicalUrl) {
      postBody.canonical_url = req.canonicalUrl;
    }

    const res = await ctx.fetchImpl(`${baseUrl}/ghost/api/admin/posts/?source=html`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Ghost ${jwt}`,
      },
      body: JSON.stringify({ posts: [postBody] }),
    });

    if (!res.ok) {
      const text = (await res.text()).slice(0, 300);
      return {
        platform: "ghost",
        mode: "local",
        ok: false,
        status: "error",
        error: `Ghost HTTP ${res.status}: ${text}`,
      };
    }

    const data = (await res.json()) as { posts?: Array<{ id?: string; url?: string }> };
    const created = data.posts?.[0];
    return {
      platform: "ghost",
      mode: "local",
      ok: true,
      id: created?.id,
      url: created?.url,
      status: req.draft ? "draft" : "published",
    };
  }
}
