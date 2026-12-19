import assert from "node:assert/strict";
import test from "node:test";
import { createMcpHandler } from "../src/mcp.js";

test("MCP JSON-RPC handler supports initialize, tools/list, list_channels, validate_post, and dry_run publish_post", async () => {
  const handle = createMcpHandler({ env: {} });

  const init = await handle({ jsonrpc: "2.0", id: 1, method: "initialize" });
  assert.equal((init?.result as { serverInfo: { name: string } }).serverInfo.name, "postzebra");

  const list = await handle({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  const tools = (list?.result as { tools: Array<{ name: string }> }).tools.map((t) => t.name);
  assert.deepEqual(tools, ["list_channels", "validate_post", "publish_post", "get_cloud_status"]);

  const chResp = await handle({
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: { name: "list_channels", arguments: {} },
  });
  const chData = JSON.parse(
    (chResp?.result as { content: Array<{ text: string }> }).content[0].text
  ) as { channels: Array<{ id: string }> };
  assert.equal(chData.channels.length, 26);

  const pubResp = await handle({
    jsonrpc: "2.0",
    id: 4,
    method: "tools/call",
    params: {
      name: "publish_post",
      arguments: {
        channels: ["devto", "x"],
        title: "Dry Run Title",
        body: "Hello agents",
        dry_run: true,
      },
    },
  });
  const pubData = JSON.parse(
    (pubResp?.result as { content: Array<{ text: string }> }).content[0].text
  ) as { results: Array<{ platform: string; status: string }> };
  assert.equal(pubData.results.length, 2);
  assert.equal(pubData.results[0].status, "dry_run");
  assert.equal(pubData.results[1].status, "dry_run");
});

test("MCP publish_post routes cloud-only channels to ShowInAI Cloud", async () => {
  let calledUrl = "";
  const mockFetch: typeof fetch = async (input) => {
    calledUrl = String(input);
    return new Response(
      JSON.stringify({ results: [{ channel: "linkedin", ok: true, status: "queued", id: "dlv_1" }] }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };
  const handle = createMcpHandler({
    env: { SHOWINAI_API_TOKEN: "ac_live_showinai_test" },
    fetchImpl: mockFetch,
  });

  const resp = await handle({
    jsonrpc: "2.0",
    id: 5,
    method: "tools/call",
    params: {
      name: "publish_post",
      arguments: { channels: ["linkedin"], body: "Launching PostZebra!" },
    },
  });
  assert.ok(calledUrl.endsWith("/v1/integrations/publish"));
  const data = JSON.parse((resp?.result as { content: Array<{ text: string }> }).content[0].text);
  assert.equal(data.results[0].ok, true);
  assert.equal(data.results[0].mode, "cloud");
});
