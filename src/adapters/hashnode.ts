import type { AdapterContext, ChannelAdapter, PlatformDescriptor, PublishRequest, PublishResult } from "../types.js";
import { normalizeTags } from "../validator.js";

const DESCRIPTOR: PlatformDescriptor = {
  id: "hashnode",
  name: "Hashnode",
  category: "blog_cms",
  execution: "local_or_cloud",
  requiresTitle: true,
  envVars: ["HASHNODE_TOKEN", "HASHNODE_PUBLICATION_ID"],
  notes: "Generate a Personal Access Token in Hashnode Developer Settings and copy your Publication ID.",
};

const PUBLISH_MUTATION = `
mutation PublishPost($input: PublishPostInput!) {
  publishPost(input: $input) {
    post { id url }
  }
}`;

export class HashnodeAdapter implements ChannelAdapter {
  readonly descriptor = DESCRIPTOR;

  isConfigured(env: Record<string, string | undefined>): boolean {
    return Boolean(env.HASHNODE_TOKEN?.trim() && env.HASHNODE_PUBLICATION_ID?.trim());
  }

  async publish(req: PublishRequest, ctx: AdapterContext): Promise<PublishResult> {
    const token = ctx.env.HASHNODE_TOKEN?.trim();
    const publicationId = ctx.env.HASHNODE_PUBLICATION_ID?.trim();
    if (!token || !publicationId) {
      return {
        platform: "hashnode",
        mode: "local",
        ok: false,
        status: "error",
        error: "Missing HASHNODE_TOKEN or HASHNODE_PUBLICATION_ID",
        hint: DESCRIPTOR.notes,
      };
    }

    const tags = normalizeTags(req.tags).slice(0, 5).map((slug) => ({ slug, name: slug }));
    const input: Record<string, unknown> = {
      title: (req.title ?? "").trim(),
      contentMarkdown: req.body,
      publicationId,
      tags,
    };
    if (req.canonicalUrl) {
      input.originalArticleURL = req.canonicalUrl;
    }

    const res = await ctx.fetchImpl("https://gql.hashnode.com/", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: token,
      },
      body: JSON.stringify({ query: PUBLISH_MUTATION, variables: { input } }),
    });

    if (!res.ok) {
      const text = (await res.text()).slice(0, 300);
      return {
        platform: "hashnode",
        mode: "local",
        ok: false,
        status: "error",
        error: `Hashnode HTTP ${res.status}: ${text}`,
      };
    }

    const json = (await res.json()) as {
      data?: { publishPost?: { post?: { id?: string; url?: string } } };
      errors?: Array<{ message?: string }>;
    };
    if (json.errors && json.errors.length > 0) {
      return {
        platform: "hashnode",
        mode: "local",
        ok: false,
        status: "error",
        error: json.errors.map((e) => e.message ?? "GraphQL error").join("; "),
      };
    }
    const post = json.data?.publishPost?.post;
    return {
      platform: "hashnode",
      mode: "local",
      ok: true,
      id: post?.id,
      url: post?.url,
      status: "published",
    };
  }
}
