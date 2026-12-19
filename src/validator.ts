import type { PlatformDescriptor, PlatformId, PublishRequest, ValidationIssue } from "./types.js";

const SHORT_POST_LIMITS: Partial<Record<PlatformId, number>> = {
  bluesky: 300,
  mastodon: 500,
  x: 280,
  threads: 500,
  discord: 2000,
  telegram: 4096,
  linkedin: 3000,
};

export function normalizeTags(tags?: string[]): string[] {
  if (!tags || tags.length === 0) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of tags) {
    const cleaned = raw
      .trim()
      .toLowerCase()
      .replace(/^#+/, "")
      .replace(/[^a-z0-9_-]+/g, "");
    if (cleaned && !seen.has(cleaned)) {
      seen.add(cleaned);
      out.push(cleaned);
    }
  }
  return out;
}

export function splitIntoThread(text: string, maxChars: number): string[] {
  const normalized = text.trim();
  if (normalized.length <= maxChars) return [normalized];

  const paragraphs = normalized.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let current = "";

  const pushWordSplit = (block: string) => {
    const words = block.split(/\s+/);
    let buf = "";
    for (const w of words) {
      if (!buf) {
        buf = w.slice(0, maxChars);
      } else if (buf.length + 1 + w.length <= maxChars) {
        buf += " " + w;
      } else {
        chunks.push(buf);
        buf = w.slice(0, maxChars);
      }
    }
    if (buf) chunks.push(buf);
  };

  for (const para of paragraphs) {
    if (!current) {
      if (para.length <= maxChars) current = para;
      else pushWordSplit(para);
    } else if (current.length + 2 + para.length <= maxChars) {
      current += "\n\n" + para;
    } else {
      chunks.push(current);
      current = "";
      if (para.length <= maxChars) current = para;
      else pushWordSplit(para);
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export function formatShortSocialBody(req: PublishRequest, maxChars: number): string {
  const parts: string[] = [];
  if (req.title && !req.body.trim().startsWith(req.title.trim())) {
    parts.push(req.title.trim());
  }
  parts.push(req.body.trim());
  if (req.canonicalUrl && !req.body.includes(req.canonicalUrl)) {
    parts.push(req.canonicalUrl.trim());
  }
  const combined = parts.join("\n\n").trim();
  if (combined.length <= maxChars) return combined;
  return combined.slice(0, Math.max(1, maxChars - 1)).trimEnd() + "…";
}

export function detectSecretLeak(text: string): string | null {
  if (!text) return null;
  const pemMarkers = [
    "-----BEGIN PRIVATE KEY-----",
    "-----BEGIN RSA PRIVATE KEY-----",
    "-----BEGIN OPENSSH PRIVATE KEY-----",
    "-----BEGIN EC PRIVATE KEY-----",
    "-----BEGIN PGP PRIVATE KEY BLOCK-----",
  ];
  for (const m of pemMarkers) {
    if (text.includes(m)) return "private_key_pem";
  }
  const patterns: Array<[RegExp, string]> = [
    [/(?:^|[^A-Za-z0-9_.-])ac_(?:live|test)_[A-Za-z0-9_.-]{16,}/, "workspace_api_key"],
    [/(?:^|[^A-Za-z0-9_.-])sk-(?:proj|ant)-[A-Za-z0-9_-]{20,}/, "llm_api_key"],
    [/(?:^|[^A-Za-z0-9_.-])(?:sk|rk)_live_[A-Za-z0-9]{16,}/, "payment_secret_key"],
    [/(?:^|[^A-Za-z0-9_.-])(?:ghp|gho|ghu|ghs)_[A-Za-z0-9]{20,}/, "github_token"],
    [/(?:^|[^A-Za-z0-9_.-])github_pat_[A-Za-z0-9_]{24,}/, "github_token"],
    [/(?:^|[^A-Za-z0-9_.-])xox[baprs]-[A-Za-z0-9-]{20,}/, "slack_token"],
    [/(?:^|[^A-Za-z0-9_.-])AKIA[0-9A-Z]{16}(?:$|[^A-Za-z0-9])/, "aws_access_key"],
    [/(?:^|[^A-Za-z0-9_.-])AIza[0-9A-Za-z_-]{32,}/, "google_api_key"],
    [/Bearer\s+eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/, "bearer_jwt"],
  ];
  for (const [re, label] of patterns) {
    if (re.test(text)) return label;
  }
  return null;
}

export function validateSafeGitHubFilePath(rawPath: string): { ok: true; normalized: string } | { ok: false; error: string } {
  const cleaned = rawPath.trim().replace(/^\/+/, "");
  if (!cleaned) return { ok: false, error: "filePath must not be empty" };
  if (cleaned.includes("\\") || cleaned.includes("\0") || cleaned.includes("..")) {
    return { ok: false, error: "filePath must not contain path traversal ('..'), backslashes, or null bytes" };
  }
  const segments = cleaned.split("/");
  for (const seg of segments) {
    if (!seg || seg === "." || seg === ".." || seg.startsWith(".")) {
      return {
        ok: false,
        error: "filePath must not target hidden directories or dotfiles (such as .github/workflows or .git)",
      };
    }
  }
  if (!/\.(?:md|mdx)$/i.test(cleaned)) {
    return { ok: false, error: "filePath for github_pr must end with .md or .mdx" };
  }
  return { ok: true, normalized: cleaned };
}

export function validatePublishRequest(
  req: PublishRequest,
  descriptors: PlatformDescriptor[]
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const body = (req.body ?? "").trim();
  const primaryPlatform = descriptors[0]?.id ?? "devto";

  const titleLeak = req.title ? detectSecretLeak(req.title) : null;
  if (titleLeak) {
    issues.push({
      platform: primaryPlatform,
      severity: "error",
      code: "SECRET_LEAK_BLOCKED",
      message: `Blocked potential credential leak (${titleLeak}) in title.`,
    });
  }
  const bodyLeak = detectSecretLeak(body);
  if (bodyLeak) {
    issues.push({
      platform: primaryPlatform,
      severity: "error",
      code: "SECRET_LEAK_BLOCKED",
      message: `Blocked potential credential leak (${bodyLeak}) in body.`,
    });
  }

  if (req.scheduledAt) {
    const parsedMs = Date.parse(req.scheduledAt);
    if (!Number.isFinite(parsedMs)) {
      issues.push({
        platform: primaryPlatform,
        severity: "error",
        code: "INVALID_SCHEDULED_AT",
        message: "scheduledAt must be a valid ISO-8601 / RFC 3339 timestamp (e.g. 2026-12-25T15:00:00Z).",
      });
    } else {
      const now = Date.now();
      if (parsedMs < now + 30_000) {
        issues.push({
          platform: primaryPlatform,
          severity: "error",
          code: "INVALID_SCHEDULED_AT",
          message: "scheduledAt must be at least 30 seconds in the future.",
        });
      } else if (parsedMs > now + 90 * 86_400_000) {
        issues.push({
          platform: primaryPlatform,
          severity: "error",
          code: "INVALID_SCHEDULED_AT",
          message: "scheduledAt must be within 90 days from now.",
        });
      }
    }
  }

  if (req.filePath) {
    const check = validateSafeGitHubFilePath(req.filePath);
    if (!check.ok) {
      issues.push({
        platform: descriptors.some((d) => d.id === "github_pr") ? "github_pr" : primaryPlatform,
        severity: "error",
        code: "UNSAFE_FILE_PATH",
        message: check.error,
      });
    }
  }

  if (req.canonicalUrl) {
    try {
      const parsed = new URL(req.canonicalUrl);
      const host = parsed.hostname.toLowerCase();
      const isPrivateHost =
        host === "localhost" ||
        host.endsWith(".localhost") ||
        host.endsWith(".local") ||
        host.endsWith(".internal") ||
        host.endsWith(".lan") ||
        /^(?:127\.|10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.|0\.|\[?::1\]?$)/.test(host);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        issues.push({
          platform: primaryPlatform,
          severity: "error",
          code: "INVALID_CANONICAL_URL",
          message: "canonicalUrl must use http:// or https://",
        });
      } else if (isPrivateHost || parsed.username || parsed.password) {
        issues.push({
          platform: primaryPlatform,
          severity: "error",
          code: "INVALID_CANONICAL_URL",
          message: "canonicalUrl must target a public host without embedded credentials",
        });
      }
    } catch {
      issues.push({
        platform: primaryPlatform,
        severity: "error",
        code: "INVALID_CANONICAL_URL",
        message: `Invalid canonicalUrl: ${req.canonicalUrl}`,
      });
    }
  }

  for (const desc of descriptors) {
    if (!body) {
      issues.push({
        platform: desc.id,
        severity: "error",
        code: "EMPTY_BODY",
        message: `${desc.name} requires a non-empty post body.`,
      });
    }
    if (desc.requiresTitle && !(req.title ?? "").trim()) {
      issues.push({
        platform: desc.id,
        severity: "error",
        code: "MISSING_TITLE",
        message: `${desc.name} requires --title.`,
      });
    }
    const maxChars = desc.maxChars ?? SHORT_POST_LIMITS[desc.id];
    if (maxChars && body.length > maxChars) {
      issues.push({
        platform: desc.id,
        severity: "warning",
        code: "EXCEEDS_CHAR_LIMIT",
        message: `${desc.name} limit is ${maxChars} chars (input is ${body.length}); content will be truncated or split.`,
      });
    }
    if (desc.id === "devto" && (req.tags?.length ?? 0) > 4) {
      issues.push({
        platform: "devto",
        severity: "warning",
        code: "TOO_MANY_TAGS",
        message: "Dev.to allows at most 4 tags; extra tags will be trimmed.",
      });
    }
  }
  return issues;
}

export function basicMarkdownToHtml(markdown: string): string {
  const escaped = markdown
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const blocks = escaped.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return blocks
    .map((block) => {
      if (block.startsWith("### ")) return `<h3>${block.slice(4)}</h3>`;
      if (block.startsWith("## ")) return `<h2>${block.slice(3)}</h2>`;
      if (block.startsWith("# ")) return `<h1>${block.slice(2)}</h1>`;
      const inline = block
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2">$1</a>')
        .replace(/\n/g, "<br>");
      return `<p>${inline}</p>`;
    })
    .join("\n");
}
