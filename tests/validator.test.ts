import assert from "node:assert/strict";
import test from "node:test";
import { AdapterRegistry } from "../src/adapters/registry.js";
import {
  basicMarkdownToHtml,
  detectSecretLeak,
  formatShortSocialBody,
  normalizeTags,
  splitIntoThread,
  validatePublishRequest,
  validateSafeGitHubFilePath,
} from "../src/validator.js";

test("normalizeTags deduplicates and cleans symbols", () => {
  assert.deepEqual(normalizeTags(["#AI", " mcp ", "AI", "Dev-Tools!"]), ["ai", "mcp", "dev-tools"]);
});

test("splitIntoThread splits long copy cleanly within maxChars", () => {
  const chunks = splitIntoThread("First paragraph here.\n\nSecond paragraph with more text.", 30);
  assert.ok(chunks.length >= 2);
  for (const c of chunks) {
    assert.ok(c.length <= 30, `chunk exceeded 30 chars: ${c}`);
  }
});

test("formatShortSocialBody appends canonical URL and enforces limit", () => {
  const short = formatShortSocialBody(
    { title: "Launch", body: "We shipped PostZebra.", canonicalUrl: "https://postzebra.com" },
    300
  );
  assert.ok(short.includes("Launch"));
  assert.ok(short.includes("https://postzebra.com"));

  const truncated = formatShortSocialBody({ body: "a".repeat(400) }, 100);
  assert.equal(truncated.length, 100);
  assert.ok(truncated.endsWith("…"));
});

test("validatePublishRequest catches missing titles, bad URLs, and length warnings", () => {
  const reg = new AdapterRegistry();
  const issues = validatePublishRequest(
    { body: "x".repeat(350), canonicalUrl: "ftp://bad.example", tags: ["a", "b", "c", "d", "e"] },
    [reg.getDescriptor("devto")!, reg.getDescriptor("bluesky")!]
  );
  const codes = new Set(issues.map((i) => i.code));
  assert.ok(codes.has("INVALID_CANONICAL_URL"));
  assert.ok(codes.has("MISSING_TITLE"));
  assert.ok(codes.has("EXCEEDS_CHAR_LIMIT"));
  assert.ok(codes.has("TOO_MANY_TAGS"));
});

test("basicMarkdownToHtml escapes raw HTML and converts headings and links", () => {
  const html = basicMarkdownToHtml("# Title\n\nCheck **bold** and [site](https://postzebra.com) <script>x</script>");
  assert.ok(html.includes("<h1>Title</h1>"));
  assert.ok(html.includes("<strong>bold</strong>"));
  assert.ok(html.includes('<a href="https://postzebra.com">site</a>'));
  assert.equal(html.includes("<script>"), false);
});

test("security guards block secret leaks, unsafe github_pr paths, SSRF URLs, and invalid schedules", () => {
  const reg = new AdapterRegistry();
  const fakeKey = ["ac_live_", "showinai_0123456789abcdef"].join("");
  assert.equal(detectSecretLeak(`token=${fakeKey}`), "workspace_api_key");
  assert.equal(detectSecretLeak("Clean post about OAuth and MCP"), null);

  assert.equal(validateSafeGitHubFilePath(".github/workflows/ci.yml").ok, false);
  assert.equal(validateSafeGitHubFilePath("../secrets.md").ok, false);
  assert.equal(validateSafeGitHubFilePath("src/index.ts").ok, false);
  assert.equal(validateSafeGitHubFilePath("posts/2026-launch.md").ok, true);

  const issues = validatePublishRequest(
    {
      title: "Launch",
      body: `leaked ${fakeKey}`,
      canonicalUrl: "https://127.0.0.1/admin",
      filePath: ".github/workflows/pwn.yml",
      scheduledAt: "2020-01-01T00:00:00Z",
    },
    [reg.getDescriptor("github_pr")!]
  );
  const codes = new Set(issues.map((i) => i.code));
  assert.ok(codes.has("SECRET_LEAK_BLOCKED"));
  assert.ok(codes.has("INVALID_CANONICAL_URL"));
  assert.ok(codes.has("UNSAFE_FILE_PATH"));
  assert.ok(codes.has("INVALID_SCHEDULED_AT"));
});
