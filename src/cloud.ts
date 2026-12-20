import { DEFAULT_CLOUD_API_URL, DEFAULT_SHOWINAI_SITE_URL } from "./config.js";
import type { AdapterContext, PlatformId, PublishRequest, PublishResult } from "./types.js";

export const SHOWINAI_CLOUD_LANDING_URL = `${DEFAULT_SHOWINAI_SITE_URL}/features/agent-multi-platform-publishing/`;
export const SHOWINAI_CLOUD_REGISTER_URL = `${DEFAULT_SHOWINAI_SITE_URL}/register/`;

export interface CloudStatus {
  authenticated: boolean;
  apiUrl: string;
  mcpUrl: string;
  landingUrl: string;
}

export function getCloudStatus(env: Record<string, string | undefined>): CloudStatus {
  return {
    authenticated: Boolean(env.SHOWINAI_API_TOKEN?.trim()),
    apiUrl: (env.SHOWINAI_API_URL?.trim() || DEFAULT_CLOUD_API_URL).replace(/\/+$/, ""),
    mcpUrl: env.SHOWINAI_MCP_URL?.trim() || "https://mcp.showinai.com/mcp",
    landingUrl: SHOWINAI_CLOUD_LANDING_URL,
  };
}

export async function publishViaShowInAICloud(
  platforms: PlatformId[],
  req: PublishRequest,
  ctx: AdapterContext
): Promise<PublishResult[]> {
  const token = ctx.env.SHOWINAI_API_TOKEN?.trim();
  const apiUrl = (ctx.env.SHOWINAI_API_URL?.trim() || DEFAULT_CLOUD_API_URL).replace(/\/+$/, "");

  if (!token) {
    return platforms.map((platform) => ({
      platform,
      mode: "cloud",
      ok: false,
      status: "error",
      error: `Channel '${platform}' requires ShowInAI Cloud managed OAuth.`,
      hint: `Run 'postzebra login --token <SHOWINAI_API_TOKEN>' or sign up free at ${SHOWINAI_CLOUD_REGISTER_URL} (see ${SHOWINAI_CLOUD_LANDING_URL}).`,
    }));
  }

  const res = await ctx.fetchImpl(`${apiUrl}/v1/integrations/publish`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      "User-Agent": "postzebra/0.1.1",
    },
    body: JSON.stringify({
      channels: platforms,
      title: req.title,
      body: req.body,
      tags: req.tags ?? [],
      canonical_url: req.canonicalUrl,
      draft: Boolean(req.draft),
      ...(req.scheduledAt ? { scheduled_at: req.scheduledAt } : {}),
    }),
  });

  if (!res.ok) {
    const errText = (await res.text()).slice(0, 300);
    return platforms.map((platform) => ({
      platform,
      mode: "cloud",
      ok: false,
      status: "error",
      error: `ShowInAI Cloud HTTP ${res.status}: ${errText}`,
      hint: `Manage cloud channels & tokens at ${SHOWINAI_CLOUD_LANDING_URL}`,
    }));
  }

  const data = (await res.json()) as {
    results?: Array<{
      channel?: string;
      ok?: boolean;
      id?: string;
      url?: string;
      status?: string;
      error?: string;
    }>;
  };
  const byChannel = new Map((data.results ?? []).map((r) => [r.channel, r]));

  return platforms.map((platform) => {
    const item = byChannel.get(platform);
    if (!item) {
      return {
        platform,
        mode: "cloud",
        ok: true,
        status: "queued",
      };
    }
    const status =
      item.status === "published" ||
      item.status === "draft" ||
      item.status === "queued" ||
      item.status === "error"
        ? item.status
        : item.ok === false
          ? "error"
          : "queued";
    return {
      platform,
      mode: "cloud",
      ok: item.ok !== false && status !== "error",
      id: item.id,
      url: item.url,
      status,
      error: item.error,
    };
  });
}
