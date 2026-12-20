import readline from "node:readline";
import { AdapterRegistry } from "./adapters/registry.js";
import { getCloudStatus, publishViaShowInAICloud, SHOWINAI_CLOUD_LANDING_URL } from "./cloud.js";
import { resolveEffectiveEnv } from "./config.js";
import type { AdapterContext, PlatformId, PublishRequest, PublishResult } from "./types.js";
import { splitIntoThread, validatePublishRequest } from "./validator.js";

export interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

export interface McpDependencies {
  registry?: AdapterRegistry;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
}

const TOOL_DEFINITIONS = [
  {
    name: "list_channels",
    description:
      "List all 26 supported PostZebra publishing platforms, showing which 9 local BYO-Key adapters are configured and which channels use ShowInAI Cloud managed OAuth.",
    inputSchema: {
      type: "object",
      properties: {
        category: {
          type: "string",
          enum: ["social", "blog_cms", "community", "video", "podcast"],
          description: "Optional category filter.",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "validate_post",
    description:
      "Validate post title, body, canonical URL, tags, and per-platform character limits before publishing.",
    inputSchema: {
      type: "object",
      required: ["channels", "body"],
      properties: {
        channels: {
          type: "array",
          items: { type: "string" },
          minItems: 1,
        },
        title: { type: "string" },
        body: { type: "string" },
        tags: { type: "array", items: { type: "string" } },
        canonical_url: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "publish_post",
    description:
      "Publish or dry-run a post across one or more channels. Uses local BYO-Key adapters for configured free platforms and ShowInAI Cloud for managed OAuth channels or when mode='cloud'.",
    inputSchema: {
      type: "object",
      required: ["channels", "body"],
      properties: {
        channels: {
          type: "array",
          items: { type: "string" },
          minItems: 1,
        },
        title: { type: "string" },
        body: { type: "string" },
        tags: { type: "array", items: { type: "string" } },
        canonical_url: { type: "string" },
        draft: { type: "boolean", default: false },
        scheduled_at: { type: "string", description: "Optional future UTC RFC 3339 timestamp (<= 90d) for scheduled cloud publishing." },
        dry_run: { type: "boolean", default: false },
        mode: { type: "string", enum: ["auto", "local", "cloud"], default: "auto" },
        file_path: { type: "string", description: "Target markdown path (.md/.mdx) when publishing via github_pr." },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_cloud_status",
    description:
      "Inspect ShowInAI Cloud authentication state, hosted MCP endpoint, and links for managed OAuth across 25+ platforms.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
];

export async function dispatchPublish(
  channels: PlatformId[],
  req: PublishRequest,
  mode: "auto" | "local" | "cloud",
  registry: AdapterRegistry,
  ctx: AdapterContext
): Promise<PublishResult[]> {
  if (req.dryRun) {
    return channels.map((platform) => {
      const adapter = registry.getLocalAdapter(platform);
      const willUseCloud = mode === "cloud" || !adapter || (mode === "auto" && !adapter.isConfigured(ctx.env));
      return {
        platform,
        mode: "dry_run",
        ok: true,
        status: "dry_run",
        hint: willUseCloud
          ? `Would dispatch via ShowInAI Cloud (${SHOWINAI_CLOUD_LANDING_URL})`
          : `Would publish locally via ${platform} adapter`,
      };
    });
  }

  const localTargets: PlatformId[] = [];
  const cloudTargets: PlatformId[] = [];

  for (const ch of channels) {
    const adapter = registry.getLocalAdapter(ch);
    if (mode === "cloud") {
      cloudTargets.push(ch);
    } else if (mode === "local") {
      localTargets.push(ch);
    } else {
      if (adapter && adapter.isConfigured(ctx.env)) {
        localTargets.push(ch);
      } else if (!adapter) {
        cloudTargets.push(ch);
      } else if (ctx.env.SHOWINAI_API_TOKEN?.trim()) {
        cloudTargets.push(ch);
      } else {
        localTargets.push(ch);
      }
    }
  }

  const localResults = await Promise.all(
    localTargets.map(async (platform): Promise<PublishResult> => {
      const adapter = registry.getLocalAdapter(platform);
      if (!adapter) {
        return {
          platform,
          mode: "local",
          ok: false,
          status: "error",
          error: `Channel '${platform}' is a ShowInAI Cloud managed OAuth channel.`,
          hint: `Run 'postzebra login' or visit ${SHOWINAI_CLOUD_LANDING_URL}`,
        };
      }
      try {
        return await adapter.publish(req, ctx);
      } catch (err) {
        return {
          platform,
          mode: "local",
          ok: false,
          status: "error",
          error: err instanceof Error ? err.message : String(err),
        };
      }
    })
  );

  const cloudResults =
    cloudTargets.length > 0 ? await publishViaShowInAICloud(cloudTargets, req, ctx) : [];

  const byPlatform = new Map<PlatformId, PublishResult>();
  for (const r of [...localResults, ...cloudResults]) {
    byPlatform.set(r.platform, r);
  }
  return channels.map((c) => byPlatform.get(c)!);
}

export function createMcpHandler(deps: McpDependencies = {}) {
  const registry = deps.registry ?? new AdapterRegistry();
  const env = deps.env ?? resolveEffectiveEnv();
  const fetchImpl = deps.fetchImpl ?? globalThis.fetch;

  return async function handleMessage(msg: JsonRpcRequest): Promise<JsonRpcResponse | null> {
    const id = msg.id ?? null;

    if (msg.method === "notifications/initialized") {
      return null;
    }

    if (msg.method === "ping") {
      return { jsonrpc: "2.0", id, result: {} };
    }

    if (msg.method === "initialize") {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: "2025-03-26",
          capabilities: { tools: {} },
          serverInfo: {
            name: "postzebra",
            version: "0.1.1",
          },
        },
      };
    }

    if (msg.method === "tools/list") {
      return {
        jsonrpc: "2.0",
        id,
        result: { tools: TOOL_DEFINITIONS },
      };
    }

    if (msg.method === "tools/call") {
      const params = (msg.params ?? {}) as { name?: string; arguments?: Record<string, unknown> };
      const toolName = params.name;
      const args = params.arguments ?? {};

      try {
        if (toolName === "list_channels") {
          const categoryFilter = typeof args.category === "string" ? args.category : undefined;
          const items = registry
            .listDescriptors()
            .filter((d) => !categoryFilter || d.category === categoryFilter)
            .map((d) => {
              const adapter = registry.getLocalAdapter(d.id);
              return {
                ...d,
                local_configured: adapter ? adapter.isConfigured(env) : false,
              };
            });
          return {
            jsonrpc: "2.0",
            id,
            result: {
              content: [{ type: "text", text: JSON.stringify({ channels: items }, null, 2) }],
            },
          };
        }

        if (toolName === "get_cloud_status") {
          const status = getCloudStatus(env);
          return {
            jsonrpc: "2.0",
            id,
            result: {
              content: [{ type: "text", text: JSON.stringify(status, null, 2) }],
            },
          };
        }

        if (toolName === "validate_post") {
          const rawChannels = Array.isArray(args.channels) ? args.channels.map(String) : [];
          const unknown = rawChannels.filter((c) => !registry.isKnownPlatform(c));
          if (unknown.length > 0) {
            return {
              jsonrpc: "2.0",
              id,
              result: {
                isError: true,
                content: [{ type: "text", text: `Unknown platform(s): ${unknown.join(", ")}` }],
              },
            };
          }
          const descriptors = rawChannels.map((c) => registry.getDescriptor(c as PlatformId)!);
          const req: PublishRequest = {
            title: typeof args.title === "string" ? args.title : undefined,
            body: typeof args.body === "string" ? args.body : "",
            tags: Array.isArray(args.tags) ? args.tags.map(String) : undefined,
            canonicalUrl: typeof args.canonical_url === "string" ? args.canonical_url : undefined,
          };
          const issues = validatePublishRequest(req, descriptors);
          const payload = {
            valid: issues.every((i) => i.severity !== "error"),
            issues,
            thread_preview_300: splitIntoThread(req.body, 300),
          };
          return {
            jsonrpc: "2.0",
            id,
            result: {
              content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
            },
          };
        }

        if (toolName === "publish_post") {
          const rawChannels = Array.isArray(args.channels) ? args.channels.map(String) : [];
          const unknown = rawChannels.filter((c) => !registry.isKnownPlatform(c));
          if (unknown.length > 0) {
            return {
              jsonrpc: "2.0",
              id,
              result: {
                isError: true,
                content: [{ type: "text", text: `Unknown platform(s): ${unknown.join(", ")}` }],
              },
            };
          }
          const channels = rawChannels as PlatformId[];
          const req: PublishRequest = {
            title: typeof args.title === "string" ? args.title : undefined,
            body: typeof args.body === "string" ? args.body : "",
            tags: Array.isArray(args.tags) ? args.tags.map(String) : undefined,
            canonicalUrl: typeof args.canonical_url === "string" ? args.canonical_url : undefined,
            draft: Boolean(args.draft),
            scheduledAt: typeof args.scheduled_at === "string" ? args.scheduled_at : undefined,
            dryRun: Boolean(args.dry_run),
            filePath: typeof args.file_path === "string" ? args.file_path : undefined,
          };
          const isReadOnly =
            env.POSTZEBRA_READ_ONLY === "1" ||
            String(env.POSTZEBRA_READ_ONLY || "").toLowerCase() === "true";
          if (isReadOnly && !req.dryRun) {
            return {
              jsonrpc: "2.0",
              id,
              result: {
                isError: true,
                content: [
                  {
                    type: "text",
                    text: "POSTZEBRA_READ_ONLY is enabled: live publish_post calls are blocked. Pass dry_run=true or disable POSTZEBRA_READ_ONLY to publish.",
                  },
                ],
              },
            };
          }
          const descriptors = channels.map((c) => registry.getDescriptor(c)!);
          const issues = validatePublishRequest(req, descriptors);
          const errors = issues.filter((i) => i.severity === "error");
          if (errors.length > 0) {
            return {
              jsonrpc: "2.0",
              id,
              result: {
                isError: true,
                content: [{ type: "text", text: JSON.stringify({ errors }, null, 2) }],
              },
            };
          }
          const mode =
            args.mode === "local" || args.mode === "cloud" || args.mode === "auto"
              ? args.mode
              : "auto";
          const results = await dispatchPublish(channels, req, mode, registry, { env, fetchImpl });
          return {
            jsonrpc: "2.0",
            id,
            result: {
              isError: results.some((r) => !r.ok),
              content: [{ type: "text", text: JSON.stringify({ results }, null, 2) }],
            },
          };
        }

        return {
          jsonrpc: "2.0",
          id,
          error: { code: -32601, message: `Unknown tool: ${String(toolName)}` },
        };
      } catch (err) {
        return {
          jsonrpc: "2.0",
          id,
          error: { code: -32603, message: err instanceof Error ? err.message : String(err) },
        };
      }
    }

    return {
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Method not found: ${msg.method}` },
    };
  };
}

export function startMcpStdioServer(deps: McpDependencies = {}): void {
  const handle = createMcpHandler(deps);
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const req = JSON.parse(trimmed) as JsonRpcRequest;
      const resp = await handle(req);
      if (resp !== null) {
        process.stdout.write(JSON.stringify(resp) + "\n");
      }
    } catch (err) {
      const errResp: JsonRpcResponse = {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: err instanceof Error ? err.message : "Parse error" },
      };
      process.stdout.write(JSON.stringify(errResp) + "\n");
    }
  });
}
