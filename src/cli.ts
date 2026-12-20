#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { AdapterRegistry } from "./adapters/registry.js";
import { getCloudStatus, SHOWINAI_CLOUD_LANDING_URL, SHOWINAI_CLOUD_REGISTER_URL } from "./cloud.js";
import { loadConfig, resolveEffectiveEnv, saveConfig } from "./config.js";
import { dispatchPublish, startMcpStdioServer } from "./mcp.js";
import type { PlatformId, PublishRequest } from "./types.js";
import { validatePublishRequest } from "./validator.js";

const VERSION = "0.1.1";

function printHelp(): void {
  console.log(`PostZebra v${VERSION} — Open-Source Multi-Platform Publishing CLI & MCP (by ShowInAI)

Usage:
  postzebra publish --channels <list> [--title <text>] --body <text|file.md> [options]
  postzebra validate --channels <list> [--title <text>] --body <text|file.md>
  postzebra channels [--json]
  postzebra login --token <SHOWINAI_API_TOKEN>
  postzebra logout
  postzebra status [--json]
  postzebra mcp                    Start local MCP server (stdio) for Claude Code / OpenClaw / Cursor

Publish Options:
  --channels, -c   Comma-separated platform IDs (e.g. devto,bluesky,wordpress,x,linkedin)
  --title, -t      Post or article title (required for blog/CMS platforms)
  --body, -b       Inline text OR path to a local .md/.txt file
  --tags           Comma-separated tags (e.g. ai,mcp,devtools)
  --canonical      Canonical source URL
  --file-path      Target markdown path for github_pr (default: posts/<slug>.md)
  --draft          Publish as draft where supported
  --schedule       Future UTC RFC 3339 timestamp for scheduled cloud publish (e.g. 2026-12-25T15:00:00Z)
  --dry-run        Validate and simulate without network calls
  --mode           auto (default) | local | cloud
  --read-only      (for mcp) Block live publish_post calls while allowing validate/dry_run
  --json           Output machine-readable JSON

Local BYO-Key Channels (9, free forever):
  devto, hashnode, ghost, wordpress, bluesky, mastodon, discord, telegram, github_pr

ShowInAI Cloud Managed OAuth Channels (17+):
  x, linkedin, threads, instagram, facebook, pinterest, reddit, youtube, vimeo,
  shopify, webflow, hubspot, tumblr, medium, substack, spotify_podcast, apple_podcast

Docs:  https://postzebra.com
Cloud: ${SHOWINAI_CLOUD_LANDING_URL}
`);
}

function parseFlags(argv: string[]): { positional: string[]; flags: Record<string, string | boolean> } {
  const positional: string[] = [];
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      const eq = arg.indexOf("=");
      if (eq !== -1) {
        flags[arg.slice(2, eq)] = arg.slice(eq + 1);
      } else {
        const key = arg.slice(2);
        const next = argv[i + 1];
        if (next !== undefined && !next.startsWith("-")) {
          flags[key] = next;
          i++;
        } else {
          flags[key] = true;
        }
      }
    } else if (arg.startsWith("-") && arg.length === 2) {
      const aliasMap: Record<string, string> = {
        c: "channels",
        t: "title",
        b: "body",
        h: "help",
        v: "version",
      };
      const key = aliasMap[arg[1]] ?? arg[1];
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith("-") && key !== "help" && key !== "version") {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags };
}

function isSensitiveBodyFilePath(filePath: string): boolean {
  const resolved = path.resolve(filePath);
  const base = path.basename(resolved).toLowerCase();
  const normalized = resolved.replace(/\\/g, "/").toLowerCase();
  if (
    base === ".env" ||
    base.startsWith(".env.") ||
    base.endsWith(".pem") ||
    base.endsWith(".key") ||
    base === "id_rsa" ||
    base === "id_ed25519" ||
    base === "credentials"
  ) {
    return true;
  }
  if (
    normalized.includes("/.ssh/") ||
    normalized.includes("/.aws/") ||
    normalized.includes("/.postzebra/") ||
    normalized.startsWith("/etc/")
  ) {
    return true;
  }
  return false;
}

function resolveBodyInput(rawBody: string): string {
  const trimmed = rawBody.trim();
  if (trimmed && !trimmed.includes("\n") && fs.existsSync(trimmed) && fs.statSync(trimmed).isFile()) {
    if (isSensitiveBodyFilePath(trimmed)) {
      throw new Error(`Refusing to read sensitive file path as post body: ${trimmed}`);
    }
    return fs.readFileSync(path.resolve(trimmed), "utf8");
  }
  return rawBody;
}

export async function runCli(
  argv: string[],
  envInput: Record<string, string | undefined> = process.env,
  fetchImpl: typeof fetch = globalThis.fetch
): Promise<number> {
  const { positional, flags } = parseFlags(argv);
  const cmd = positional[0];

  if (flags.version || cmd === "version") {
    console.log(VERSION);
    return 0;
  }
  if (!cmd || flags.help) {
    printHelp();
    return 0;
  }

  const registry = new AdapterRegistry();
  const env = resolveEffectiveEnv(envInput);
  const asJson = Boolean(flags.json);

  if (cmd === "mcp") {
    const mcpEnv = flags["read-only"] ? { ...env, POSTZEBRA_READ_ONLY: "1" } : env;
    startMcpStdioServer({ registry, env: mcpEnv, fetchImpl });
    return 0;
  }

  if (cmd === "channels") {
    const items = registry.listDescriptors().map((d) => {
      const adapter = registry.getLocalAdapter(d.id);
      return {
        id: d.id,
        name: d.name,
        category: d.category,
        execution: d.execution,
        local_configured: adapter ? adapter.isConfigured(env) : false,
        env_vars: d.envVars,
      };
    });
    if (asJson) {
      console.log(JSON.stringify({ channels: items }, null, 2));
    } else {
      console.log("LOCAL BYO-KEY CHANNELS (Free Forever):");
      for (const it of items.filter((x) => x.execution === "local_or_cloud")) {
        const mark = it.local_configured ? "[READY]" : "[SET ENV]";
        console.log(`  ${it.id.padEnd(14)} ${mark.padEnd(10)} ${it.name.padEnd(26)} (${it.env_vars.join(", ")})`);
      }
      console.log("\nSHOWINAI CLOUD MANAGED OAUTH CHANNELS:");
      for (const it of items.filter((x) => x.execution === "cloud_oauth")) {
        console.log(`  ${it.id.padEnd(16)} [CLOUD]   ${it.name}`);
      }
      console.log(`\nConnect managed OAuth channels at: ${SHOWINAI_CLOUD_LANDING_URL}`);
    }
    return 0;
  }

  if (cmd === "login") {
    const token = typeof flags.token === "string" ? flags.token.trim() : "";
    if (!token) {
      console.log(`Get a workspace API token at: ${SHOWINAI_CLOUD_REGISTER_URL}`);
      console.log(`Then run:\n  postzebra login --token ac_live_showinai_...`);
      return 1;
    }
    const cfg = loadConfig(envInput);
    cfg.cloudToken = token;
    if (typeof flags["api-url"] === "string") cfg.cloudApiUrl = flags["api-url"];
    const savedPath = saveConfig(cfg, envInput);
    console.log(`Saved ShowInAI Cloud token to ${savedPath}`);
    return 0;
  }

  if (cmd === "logout") {
    const cfg = loadConfig(envInput);
    delete cfg.cloudToken;
    const savedPath = saveConfig(cfg, envInput);
    console.log(`Cleared ShowInAI Cloud token in ${savedPath}`);
    return 0;
  }

  if (cmd === "status") {
    const cloud = getCloudStatus(env);
    const localReady = registry
      .listLocalIds()
      .filter((id) => registry.getLocalAdapter(id)?.isConfigured(env));
    const payload = { version: VERSION, local_ready_channels: localReady, cloud };
    if (asJson) {
      console.log(JSON.stringify(payload, null, 2));
    } else {
      console.log(`PostZebra v${VERSION}`);
      console.log(`Local configured channels (${localReady.length}/9): ${localReady.join(", ") || "none"}`);
      console.log(`ShowInAI Cloud: ${cloud.authenticated ? "authenticated" : "not logged in"} (${cloud.mcpUrl})`);
    }
    return 0;
  }

  if (cmd === "validate" || cmd === "publish") {
    const rawChannels =
      typeof flags.channels === "string"
        ? flags.channels
            .split(",")
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean)
        : [];
    if (rawChannels.length === 0) {
      console.error("Error: --channels is required (e.g. --channels devto,bluesky)");
      return 1;
    }
    const unknown = rawChannels.filter((c) => !registry.isKnownPlatform(c));
    if (unknown.length > 0) {
      console.error(`Error: Unknown channel(s): ${unknown.join(", ")}. Run 'postzebra channels' to list valid IDs.`);
      return 1;
    }
    const channels = rawChannels as PlatformId[];
    const bodyArg = typeof flags.body === "string" ? flags.body : "";
    let body: string;
    try {
      body = resolveBodyInput(bodyArg);
    } catch (err) {
      console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
      return 1;
    }
    const req: PublishRequest = {
      title: typeof flags.title === "string" ? flags.title : undefined,
      body,
      tags:
        typeof flags.tags === "string"
          ? flags.tags.split(",").map((s) => s.trim()).filter(Boolean)
          : undefined,
      canonicalUrl: typeof flags.canonical === "string" ? flags.canonical : undefined,
      filePath: typeof flags["file-path"] === "string" ? flags["file-path"] : undefined,
      draft: Boolean(flags.draft),
      scheduledAt: typeof flags.schedule === "string" ? flags.schedule : undefined,
      dryRun: Boolean(flags["dry-run"]),
    };

    const descriptors = channels.map((c) => registry.getDescriptor(c)!);
    const issues = validatePublishRequest(req, descriptors);
    const errors = issues.filter((i) => i.severity === "error");

    if (cmd === "validate") {
      if (asJson) {
        console.log(JSON.stringify({ valid: errors.length === 0, issues }, null, 2));
      } else if (issues.length === 0) {
        console.log(`OK: Validated cleanly for ${channels.join(", ")}`);
      } else {
        for (const iss of issues) {
          console.log(`[${iss.severity.toUpperCase()}] (${iss.platform}) ${iss.message}`);
        }
      }
      return errors.length === 0 ? 0 : 1;
    }

    if (errors.length > 0) {
      if (asJson) {
        console.log(JSON.stringify({ ok: false, errors }, null, 2));
      } else {
        for (const e of errors) console.error(`[ERROR] (${e.platform}) ${e.message}`);
      }
      return 1;
    }

    const mode =
      flags.mode === "local" || flags.mode === "cloud" || flags.mode === "auto"
        ? flags.mode
        : "auto";
    const results = await dispatchPublish(channels, req, mode, registry, { env, fetchImpl });

    if (asJson) {
      console.log(JSON.stringify({ ok: results.every((r) => r.ok), results }, null, 2));
    } else {
      for (const r of results) {
        if (r.ok) {
          console.log(`✓ [${r.platform}] ${r.status} (${r.mode})${r.url ? ` -> ${r.url}` : ""}${r.hint ? ` — ${r.hint}` : ""}`);
        } else {
          console.error(`✗ [${r.platform}] ${r.error}${r.hint ? `\n  Hint: ${r.hint}` : ""}`);
        }
      }
    }
    return results.every((r) => r.ok) ? 0 : 1;
  }

  console.error(`Unknown command: ${cmd}. Run 'postzebra --help'.`);
  return 1;
}

const isMain =
  process.argv[1] &&
  (process.argv[1].endsWith("/cli.js") ||
    process.argv[1].endsWith("\\cli.js") ||
    process.argv[1].endsWith("/postzebra"));

if (isMain) {
  runCli(process.argv.slice(2)).then((code) => {
    if (process.argv[2] !== "mcp") {
      process.exitCode = code;
    }
  });
}
