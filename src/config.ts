import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { PostZebraConfig } from "./types.js";

export const DEFAULT_CLOUD_API_URL = "https://api.showinai.com";
export const DEFAULT_CLOUD_MCP_URL = "https://mcp.showinai.com/mcp";
export const DEFAULT_SHOWINAI_SITE_URL = "https://www.showinai.com";

export function getConfigPath(env: Record<string, string | undefined> = process.env): string {
  if (env.POSTZEBRA_CONFIG) {
    return path.resolve(env.POSTZEBRA_CONFIG);
  }
  return path.join(os.homedir(), ".postzebra", "config.json");
}

export function loadConfig(env: Record<string, string | undefined> = process.env): PostZebraConfig {
  const cfgPath = getConfigPath(env);
  if (!fs.existsSync(cfgPath)) {
    return {};
  }
  try {
    const raw = fs.readFileSync(cfgPath, "utf8");
    const parsed = JSON.parse(raw) as PostZebraConfig;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function saveConfig(
  cfg: PostZebraConfig,
  env: Record<string, string | undefined> = process.env
): string {
  const cfgPath = getConfigPath(env);
  fs.mkdirSync(path.dirname(cfgPath), { recursive: true, mode: 0o700 });
  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2) + "\n", { mode: 0o600 });
  return cfgPath;
}

export function resolveEffectiveEnv(
  env: Record<string, string | undefined> = process.env
): Record<string, string | undefined> {
  const cfg = loadConfig(env);
  return {
    ...(cfg.envOverrides ?? {}),
    ...env,
    SHOWINAI_API_TOKEN: env.SHOWINAI_API_TOKEN ?? cfg.cloudToken,
    SHOWINAI_API_URL: env.SHOWINAI_API_URL ?? cfg.cloudApiUrl ?? DEFAULT_CLOUD_API_URL,
    SHOWINAI_MCP_URL: env.SHOWINAI_MCP_URL ?? cfg.cloudMcpUrl ?? DEFAULT_CLOUD_MCP_URL,
  };
}
