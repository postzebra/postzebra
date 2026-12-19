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

export function validatePublishRequest(
  req: PublishRequest,
  descriptors: PlatformDescriptor[]
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const body = (req.body ?? "").trim();

  if (req.canonicalUrl) {
    try {
      const parsed = new URL(req.canonicalUrl);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        issues.push({
          platform: descriptors[0]?.id ?? "devto",
          severity: "error",
          code: "INVALID_CANONICAL_URL",
          message: "canonicalUrl must use http:// or https://",
        });
      }
    } catch {
      issues.push({
        platform: descriptors[0]?.id ?? "devto",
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
