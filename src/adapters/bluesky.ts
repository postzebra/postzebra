import type { AdapterContext, ChannelAdapter, PlatformDescriptor, PublishRequest, PublishResult } from "../types.js";
import { formatShortSocialBody } from "../validator.js";

const DESCRIPTOR: PlatformDescriptor = {
  id: "bluesky",
  name: "Bluesky",
  category: "social",
  execution: "local_or_cloud",
  maxChars: 300,
  requiresTitle: false,
  envVars: ["BLUESKY_HANDLE", "BLUESKY_APP_PASSWORD"],
  notes: "Create an App Password in Bluesky Settings -> Privacy & Security -> App Passwords.",
};

interface BlueskyFacet {
  index: { byteStart: number; byteEnd: number };
  features: Array<{ $type: string; uri: string }>;
}

function extractUrlFacets(text: string): BlueskyFacet[] {
  const facets: BlueskyFacet[] = [];
  const regex = /https?:\/\/[^\s)]+/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const prefix = text.slice(0, match.index);
    const byteStart = Buffer.byteLength(prefix, "utf8");
    const byteEnd = byteStart + Buffer.byteLength(match[0], "utf8");
    facets.push({
      index: { byteStart, byteEnd },
      features: [{ $type: "app.bsky.richtext.facet#link", uri: match[0] }],
    });
  }
  return facets;
}

export class BlueskyAdapter implements ChannelAdapter {
  readonly descriptor = DESCRIPTOR;

  isConfigured(env: Record<string, string | undefined>): boolean {
    return Boolean(env.BLUESKY_HANDLE?.trim() && env.BLUESKY_APP_PASSWORD?.trim());
  }

  async publish(req: PublishRequest, ctx: AdapterContext): Promise<PublishResult> {
    const handle = ctx.env.BLUESKY_HANDLE?.trim();
    const password = ctx.env.BLUESKY_APP_PASSWORD?.trim();
    const pds = (ctx.env.BLUESKY_PDS_URL?.trim() || "https://bsky.social").replace(/\/+$/, "");

    if (!handle || !password) {
      return {
        platform: "bluesky",
        mode: "local",
        ok: false,
        status: "error",
        error: "Missing BLUESKY_HANDLE or BLUESKY_APP_PASSWORD",
        hint: DESCRIPTOR.notes,
      };
    }

    const sessRes = await ctx.fetchImpl(`${pds}/xrpc/com.atproto.server.createSession`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: handle, password }),
    });
    if (!sessRes.ok) {
      const errText = (await sessRes.text()).slice(0, 300);
      return {
        platform: "bluesky",
        mode: "local",
        ok: false,
        status: "error",
        error: `Bluesky auth HTTP ${sessRes.status}: ${errText}`,
      };
    }
    const session = (await sessRes.json()) as { accessJwt: string; did: string; handle?: string };

    const text = formatShortSocialBody(req, 300);
    const facets = extractUrlFacets(text);
    const record: Record<string, unknown> = {
      $type: "app.bsky.feed.post",
      text,
      createdAt: new Date().toISOString(),
    };
    if (facets.length > 0) record.facets = facets;

    const postRes = await ctx.fetchImpl(`${pds}/xrpc/com.atproto.repo.createRecord`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.accessJwt}`,
      },
      body: JSON.stringify({
        repo: session.did,
        collection: "app.bsky.feed.post",
        record,
      }),
    });
    if (!postRes.ok) {
      const errText = (await postRes.text()).slice(0, 300);
      return {
        platform: "bluesky",
        mode: "local",
        ok: false,
        status: "error",
        error: `Bluesky post HTTP ${postRes.status}: ${errText}`,
      };
    }
    const created = (await postRes.json()) as { uri?: string; cid?: string };
    const rkey = created.uri?.split("/").pop();
    const resolvedHandle = session.handle || handle;
    return {
      platform: "bluesky",
      mode: "local",
      ok: true,
      id: created.uri,
      url: rkey ? `https://bsky.app/profile/${resolvedHandle}/post/${rkey}` : undefined,
      status: "published",
    };
  }
}
