import assert from "node:assert/strict";
import test from "node:test";
import { signGhostAdminJwt } from "../src/adapters/ghost.js";
import { AdapterRegistry } from "../src/adapters/registry.js";

function jsonResp(obj: unknown, status = 200): Response {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

test("all 9 local adapters publish cleanly against mocked HTTP APIs", async () => {
  const reg = new AdapterRegistry();
  assert.equal(reg.listLocalIds().length, 9);

  const calls: string[] = [];
  const mockFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    calls.push(`${init?.method ?? "GET"} ${url}`);
    if (url.includes("dev.to/api/articles")) return jsonResp({ id: 101, url: "https://dev.to/u/p" });
    if (url.includes("gql.hashnode.com")) return jsonResp({ data: { publishPost: { post: { id: "hn1", url: "https://blog.example/p" } } } });
    if (url.includes("/ghost/api/admin/posts/")) return jsonResp({ posts: [{ id: "g1", url: "https://ghost.example/p" }] });
    if (url.includes("/wp-json/wp/v2/posts")) return jsonResp({ id: 42, link: "https://wp.example/p" });
    if (url.includes("createSession")) return jsonResp({ accessJwt: "jwt", did: "did:plc:abc", handle: "pz.bsky.social" });
    if (url.includes("createRecord")) return jsonResp({ uri: "at://did:plc:abc/app.bsky.feed.post/xyz123" });
    if (url.includes("/api/v1/statuses")) return jsonResp({ id: "m1", url: "https://mastodon.social/@pz/1" });
    if (url.includes("discord.com/api/webhooks")) return jsonResp({ id: "d1" });
    if (url.includes("api.telegram.org")) return jsonResp({ ok: true, result: { message_id: 7, chat: { username: "pz_chan" } } });
    if (url.includes("/git/ref/heads/main")) return jsonResp({ object: { sha: "deadbeef" } });
    if (url.includes("/git/refs")) return jsonResp({ ref: "refs/heads/postzebra/test" }, 201);
    if (url.includes("/contents/")) return jsonResp({ content: { sha: "cafe" } }, 201);
    if (url.includes("/pulls")) return jsonResp({ number: 12, html_url: "https://github.com/o/r/pull/12" }, 201);
    return jsonResp({ error: "unexpected url " + url }, 500);
  };

  const env: Record<string, string> = {
    DEVTO_API_KEY: "k",
    HASHNODE_TOKEN: "t",
    HASHNODE_PUBLICATION_ID: "pub1",
    GHOST_API_URL: "https://ghost.example",
    GHOST_ADMIN_API_KEY: "64ab12:00112233445566778899aabbccddeeff",
    WORDPRESS_SITE_URL: "https://wp.example",
    WORDPRESS_USERNAME: "admin",
    WORDPRESS_APP_PASSWORD: "pass",
    BLUESKY_HANDLE: "pz.bsky.social",
    BLUESKY_APP_PASSWORD: "pass",
    MASTODON_INSTANCE_URL: "https://mastodon.social",
    MASTODON_ACCESS_TOKEN: "tok",
    DISCORD_WEBHOOK_URL: "https://discord.com/api/webhooks/1/abc",
    TELEGRAM_BOT_TOKEN: "123:abc",
    TELEGRAM_CHAT_ID: "@pz_chan",
    GITHUB_TOKEN: "ghp_test",
    GITHUB_REPO: "owner/repo",
  };

  for (const id of reg.listLocalIds()) {
    const adapter = reg.getLocalAdapter(id)!;
    assert.equal(adapter.isConfigured(env), true, `${id} should be configured`);
    const res = await adapter.publish(
      {
        title: "Hello PostZebra",
        body: "Shipping content everywhere at https://postzebra.com",
        tags: ["ai", "mcp"],
        canonicalUrl: "https://postzebra.com/launch",
      },
      { env, fetchImpl: mockFetch }
    );
    assert.equal(res.ok, true, `${id} failed: ${res.error}`);
    assert.equal(res.mode, "local");
  }

  // Verify Ghost JWT structure
  const jwt = signGhostAdminJwt(env.GHOST_ADMIN_API_KEY, 1700000000);
  assert.equal(jwt.split(".").length, 3);
  assert.ok(calls.some((c) => c.includes("/pulls")));
});
