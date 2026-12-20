<p align="center">
  <a href="https://postzebra.com/">
    <img src="https://postzebra.com/og-image.png" alt="PostZebra — Publish everywhere. Zero bloat." width="100%" />
  </a>
</p>

<h1 align="center">PostZebra</h1>

<p align="center">
  <strong>Publish everywhere. Zero bloat.</strong><br />
  The lightweight, zero-dependency publishing MCP &amp; CLI for Claude Code, OpenClaw, Cursor, and ChatGPT.<br />
  Simple to run. Safe by default.
</p>

<p align="center">
  <code>0 dependencies</code> &nbsp;·&nbsp;
  <code>No Docker or DB</code> &nbsp;·&nbsp;
  <code>Secret-leak DLP</code> &nbsp;·&nbsp;
  <code>MIT License</code>
</p>

<p align="center">
  <a href="https://postzebra.com/">Website</a> &nbsp;·&nbsp;
  <a href="https://www.npmjs.com/package/postzebra">npm</a> &nbsp;·&nbsp;
  <a href="https://www.showinai.com/features/agent-multi-platform-publishing/">ShowInAI Cloud (25+ OAuth)</a> &nbsp;·&nbsp;
  <a href="./SKILL.md">SKILL.md</a> &nbsp;·&nbsp;
  <a href="https://postzebra.com/llms.txt">llms.txt</a>
</p>

---

## Connect MCP in 10 Seconds

Drop this into Claude Code, OpenClaw, or Cursor — **0 runtime dependencies**, no Docker, no Postgres, no Redis:

```json
{
  "mcpServers": {
    "postzebra": {
      "command": "npx",
      "args": ["-y", "postzebra", "mcp"]
    }
  }
}
```

Or run directly from your terminal:

```bash
# 1. Inspect available local & cloud channels
npx -y postzebra channels

# 2. Validate copy, tags, limits & scan for leaked secrets (dry-run)
npx -y postzebra validate --channels devto,bluesky --title "Launch" --body ./post.md

# 3. Publish in one command
npx -y postzebra publish --channels devto,bluesky --title "Launch" --body ./post.md --tags ai,devtools
```

---

## Why PostZebra

- **`0` runtime dependencies** — Pure TypeScript on Node 20+ native `fetch`. Verify with `npm view postzebra dependencies`.
- **Validate, then publish** — Pre-flight checks character limits, canonical URLs, and thread splits before anything goes live.
- **Safe by default for AI agents** — Built-in secret-leak DLP scanner, sensitive path blocker (`.env`, `~/.ssh`, `*.pem`), `.github/workflows/` PR lock, and `--read-only` MCP mode (`npx -y postzebra mcp --read-only`).
- **Start local, scale to cloud** — 9 free local BYO-Key adapters out of the box; switch to 25+ managed OAuth channels & scheduling with one login.

---

## Scale to ShowInAI Cloud (25+ Managed OAuth Channels)

Skip developer app reviews on X, LinkedIn, Instagram, Threads, Reddit, Shopify, and Webflow — with timed scheduling (`--schedule`) and 48-hour live URL verification:

```bash
npx -y postzebra login --token ac_live_showinai_...
npx -y postzebra publish \
  --channels x,linkedin,wordpress \
  --title "Launch" \
  --body ./post.md \
  --schedule 2026-12-25T15:00:00Z \
  --mode cloud
```

Or connect directly to the hosted Streamable HTTP MCP endpoint ([docs](https://www.showinai.com/features/mcp-indexnow-integrations/)):

```json
{
  "mcpServers": {
    "showinai": {
      "url": "https://mcp.showinai.com/mcp",
      "headers": {
        "Authorization": "Bearer ac_live_showinai_..."
      }
    }
  }
}
```

---

## Local vs. ShowInAI Cloud

| | PostZebra Local (MIT · Free) | [ShowInAI Cloud](https://www.showinai.com/features/agent-multi-platform-publishing/) |
| :--- | :--- | :--- |
| **Runtime** | `npx -y postzebra` (`0` deps, no Docker/DB) | 1-click managed OAuth, zero developer apps |
| **Blogs & CMS** | Dev.to, Hashnode, Ghost, WordPress, GitHub PR | + Shopify, Webflow, HubSpot, Medium, Substack |
| **Social & Community** | Bluesky, Mastodon, Discord, Telegram | + X, LinkedIn, Threads, Instagram, Facebook, Pinterest, Reddit, Tumblr |
| **Scheduling & Safety** | Dry-run, DLP secret scan, `--read-only` MCP | + `--schedule` queue, human approval gates, workspace-scoped keys |
| **Post-Publish Proof** | Immediate API response | 48-hour live URL verification + AI citation & GA4 traffic attribution |

---

## Under the Hood (Details)

<details>
<summary><strong>Built-in Security Guardrails</strong></summary>

- **Secret-leak DLP scanner**: Blocks accidental publication of API keys (`sk-`, `ghp_`, `ac_live_`, AWS keys, JWTs, PEM private keys) before any network call, with zero secret echo in errors.
- **Sensitive path lock**: `--body` refuses to read `.env`, `~/.ssh`, `~/.aws`, `~/.postzebra`, or `*.pem` / `*.key` files to defend against prompt-injection exfiltration.
- **GitHub PR safety**: Rejects `..` path traversal and refuses writes to `.github/workflows/`.
- **Read-only MCP mode**: Pass `--read-only` or set `POSTZEBRA_READ_ONLY=1` to restrict MCP sessions strictly to channel inspection and validation.

</details>

<details>
<summary><strong>Local Environment Variables (9 BYO-Key Adapters)</strong></summary>

| Platform | Required Environment Variables |
| :--- | :--- |
| `devto` | `DEVTO_API_KEY` |
| `hashnode` | `HASHNODE_TOKEN`, `HASHNODE_PUBLICATION_ID` |
| `ghost` | `GHOST_API_URL`, `GHOST_ADMIN_API_KEY` (`id:hex_secret`) |
| `wordpress` | `WORDPRESS_SITE_URL`, `WORDPRESS_USERNAME`, `WORDPRESS_APP_PASSWORD` |
| `bluesky` | `BLUESKY_HANDLE`, `BLUESKY_APP_PASSWORD` *(optional `BLUESKY_PDS_URL`)* |
| `mastodon` | `MASTODON_INSTANCE_URL`, `MASTODON_ACCESS_TOKEN` |
| `discord` | `DISCORD_WEBHOOK_URL` |
| `telegram` | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` |
| `github_pr` | `GITHUB_TOKEN`, `GITHUB_REPO` (`owner/repo`) *(optional `GITHUB_BASE_BRANCH`)* |

</details>

<details>
<summary><strong>Agent Skill (<code>SKILL.md</code>) &amp; Development</strong></summary>

Drop [`SKILL.md`](./SKILL.md) into your Claude Code, OpenClaw, or Cursor skills directory so agents validate copy, split threads, and cross-post safely on command.

```bash
npm install
npm run typecheck
npm test
```

</details>

---

## License

MIT — Built by [ShowInAI](https://www.showinai.com/).
