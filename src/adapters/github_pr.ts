import type { AdapterContext, ChannelAdapter, PlatformDescriptor, PublishRequest, PublishResult } from "../types.js";
import { validateSafeGitHubFilePath } from "../validator.js";

const DESCRIPTOR: PlatformDescriptor = {
  id: "github_pr",
  name: "GitHub Pull Request (Docs / Blog)",
  category: "blog_cms",
  execution: "local_or_cloud",
  requiresTitle: true,
  envVars: ["GITHUB_TOKEN", "GITHUB_REPO"],
  notes: "Set GITHUB_TOKEN (contents+pull_requests write) and GITHUB_REPO (owner/repo). Optional: GITHUB_BASE_BRANCH (default main).",
};

function slugify(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "post"
  );
}

export class GitHubPrAdapter implements ChannelAdapter {
  readonly descriptor = DESCRIPTOR;

  isConfigured(env: Record<string, string | undefined>): boolean {
    return Boolean(env.GITHUB_TOKEN?.trim() && env.GITHUB_REPO?.trim());
  }

  async publish(req: PublishRequest, ctx: AdapterContext): Promise<PublishResult> {
    const token = ctx.env.GITHUB_TOKEN?.trim();
    const repo = ctx.env.GITHUB_REPO?.trim();
    const baseBranch = ctx.env.GITHUB_BASE_BRANCH?.trim() || "main";

    if (!token || !repo || !repo.includes("/")) {
      return {
        platform: "github_pr",
        mode: "local",
        ok: false,
        status: "error",
        error: "Missing GITHUB_TOKEN or valid GITHUB_REPO (owner/repo)",
        hint: DESCRIPTOR.notes,
      };
    }

    const headers = {
      "Content-Type": "application/json",
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "User-Agent": "postzebra/0.1.0",
    };
    const apiBase = `https://api.github.com/repos/${repo}`;
    const title = (req.title ?? "").trim();
    const slug = slugify(title);
    const ts = Date.now().toString(36);
    const branch = `${req.branchPrefix || "postzebra"}/${slug}-${ts}`;
    const rawTargetPath = req.filePath || `posts/${slug}.md`;
    const safePath = validateSafeGitHubFilePath(rawTargetPath);
    if (!safePath.ok) {
      return {
        platform: "github_pr",
        mode: "local",
        ok: false,
        status: "error",
        error: `Unsafe github_pr target path rejected: ${safePath.error}`,
      };
    }
    const targetPath = safePath.normalized;

    const refRes = await ctx.fetchImpl(`${apiBase}/git/ref/heads/${encodeURIComponent(baseBranch)}`, {
      method: "GET",
      headers,
    });
    if (!refRes.ok) {
      return {
        platform: "github_pr",
        mode: "local",
        ok: false,
        status: "error",
        error: `GitHub get base ref HTTP ${refRes.status}: ${(await refRes.text()).slice(0, 240)}`,
      };
    }
    const refData = (await refRes.json()) as { object?: { sha?: string } };
    const sha = refData.object?.sha;
    if (!sha) {
      return { platform: "github_pr", mode: "local", ok: false, status: "error", error: "Missing base branch SHA" };
    }

    const branchRes = await ctx.fetchImpl(`${apiBase}/git/refs`, {
      method: "POST",
      headers,
      body: JSON.stringify({ ref: `refs/heads/${branch}`, sha }),
    });
    if (!branchRes.ok) {
      return {
        platform: "github_pr",
        mode: "local",
        ok: false,
        status: "error",
        error: `GitHub create branch HTTP ${branchRes.status}: ${(await branchRes.text()).slice(0, 240)}`,
      };
    }

    const contentBase64 = Buffer.from(req.body, "utf8").toString("base64");
    const putRes = await ctx.fetchImpl(`${apiBase}/contents/${targetPath.split("/").map(encodeURIComponent).join("/")}`, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        message: `docs: publish ${title}`,
        content: contentBase64,
        branch,
      }),
    });
    if (!putRes.ok) {
      return {
        platform: "github_pr",
        mode: "local",
        ok: false,
        status: "error",
        error: `GitHub commit file HTTP ${putRes.status}: ${(await putRes.text()).slice(0, 240)}`,
      };
    }

    const prRes = await ctx.fetchImpl(`${apiBase}/pulls`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        title,
        head: branch,
        base: baseBranch,
        body: `Published via PostZebra CLI.\n\nTarget path: \`${targetPath}\``,
        draft: Boolean(req.draft),
      }),
    });
    if (!prRes.ok) {
      return {
        platform: "github_pr",
        mode: "local",
        ok: false,
        status: "error",
        error: `GitHub open PR HTTP ${prRes.status}: ${(await prRes.text()).slice(0, 240)}`,
      };
    }
    const pr = (await prRes.json()) as { number?: number; html_url?: string };
    return {
      platform: "github_pr",
      mode: "local",
      ok: true,
      id: pr.number !== undefined ? String(pr.number) : undefined,
      url: pr.html_url,
      status: req.draft ? "draft" : "published",
    };
  }
}
