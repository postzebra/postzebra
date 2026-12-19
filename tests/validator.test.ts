import assert from "node:assert/strict";
import test from "node:test";
import { AdapterRegistry } from "../src/adapters/registry.js";
import {
  basicMarkdownToHtml,
  formatShortSocialBody,
  normalizeTags,
  splitIntoThread,
  validatePublishRequest,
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
