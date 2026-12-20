<p align="center">
  <a href="https://postzebra.com/">
    <img src="https://postzebra.com/og-image.png?v=2" alt="PostZebra — Publish everywhere. Zero bloat." width="100%" />
  </a>
</p>

<h1 align="center">PostZebra</h1>

<p align="center">
  <strong>Publish everywhere. Zero bloat.</strong><br />
  The simple, safe, zero-dependency open-source social media scheduler, MCP &amp; CLI for Claude Code, OpenClaw, Cursor, and ChatGPT.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/postzebra"><img src="https://img.shields.io/badge/dependencies-0-15803d?style=flat-square" alt="0 runtime dependencies" /></a>
  <a href="https://www.npmjs.com/package/postzebra"><img src="https://img.shields.io/badge/node-%3E%3D20-1d1d1f?style=flat-square" alt="Node 20+" /></a>
  <a href="https://www.npmjs.com/package/postzebra"><img src="https://img.shields.io/npm/v/postzebra?style=flat-square&color=0071e3" alt="npm version" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-515154?style=flat-square" alt="MIT License" /></a>
</p>

<p align="center">
  <a href="https://postzebra.com/">Website</a> &nbsp;·&nbsp;
  <a href="https://www.npmjs.com/package/postzebra">npm</a> &nbsp;·&nbsp;
  <a href="https://www.showinai.com/features/agent-multi-platform-publishing/">ShowInAI Cloud (25+ OAuth)</a> &nbsp;·&nbsp;
  <a href="./SKILL.md">SKILL.md</a> &nbsp;·&nbsp;
  <a href="https://postzebra.com/llms.txt">llms.txt</a>
</p>

---

## Connect in 10 Seconds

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

Or publish straight from your terminal:

```bash
npx -y postzebra publish --channels devto,bluesky --title "Launch" --body ./post.md
```

> Want dry-run validation or audit-only agents? Pass `--dry-run` on publish, or start MCP with `npx -y postzebra mcp --read-only`.

---

## Light by Design. Safe by Default.

<table>
  <tr>
    <td width="33%" valign="top">
      <strong><code>0</code> runtime dependencies</strong><br /><br />
      Pure TypeScript on Node 20+ native <code>fetch</code>. No Docker, no Postgres, no Redis, and zero supply-chain bloat. Verify with <code>npm view postzebra dependencies</code>.
    </td>
    <td width="33%" valign="top">
      <strong>Validate, then publish</strong><br /><br />
      One command or 3-line MCP config. Pre-flight checks character limits, canonical URLs, tags, and thread splits before a single byte goes live.
    </td>
    <td width="33%" valign="top">
      <strong>Safe by default</strong><br /><br />
      Built-in DLP blocks leaked API keys and PEMs before dispatch, locks <code>.env</code>, <code>~/.ssh</code>, and <code>.github/workflows/</code>, and supports <code>--read-only</code> MCP mode.
    </td>
  </tr>
</table>

---

## Start Local. Scale to Cloud.

Same CLI. Same MCP schema. Start free with your own API keys, or switch to ShowInAI Cloud when you want 1-click OAuth, scheduling, and live URL proof.

| | PostZebra Local (MIT · Free) | [ShowInAI Cloud](https://www.showinai.com/features/agent-multi-platform-publishing/) |
| :--- | :--- | :--- |
| **Runtime** | `npx -y postzebra` (`0` deps, no Docker/DB) | 1-click managed OAuth — zero developer app reviews |
| **Blogs & CMS** | Dev.to, Hashnode, Ghost, WordPress, GitHub PR | + Shopify, Webflow, HubSpot, Medium, Substack |
| **Social & Community** | Bluesky, Mastodon, Discord, Telegram | + X, LinkedIn, Threads, Instagram, Facebook, Reddit, Pinterest, Tumblr |
| **Scheduling & Safety** | Dry-run, DLP secret scan, `--read-only` MCP | + `--schedule` queue, human approval gates, workspace-scoped keys |
| **Post-Publish Proof** | Immediate API response | 48-hour live URL verification + AI citation & GA4 attribution |

---

## Under the Hood

Simple on the surface. Engineered for real production security when you look closer.

<details>
<summary><strong>Security guardrails built into every call</strong></summary>

```bash
# Refuses sensitive paths to stop prompt-injection exfiltration
$ npx -y postzebra publish --channels bluesky --body ./.env
✗ BLOCKED  Refusing to read sensitive path (.env)

# Scans title, body & excerpt for leaked credentials before any network call
$ npx -y postzebra publish --channels x --title "Debug" --body ./notes.md
✗ BLOCKED  SECRET_LEAK_BLOCKED (API key pattern detected · 0 bytes sent)

# Lock MCP sessions to inspect & validate only
$ npx -y postzebra mcp --read-only
```

- **Secret-leak DLP scanner**: Blocks accidental publication of API keys (`sk-`, `ghp_`, `ac_live_`, AWS keys, JWTs, PEM private keys) with zero secret echo in error messages.
- **Sensitive path lock**: `--body` refuses `.env`, `~/.ssh`, `~/.aws`, `~/.postzebra`, and `*.pem` / `*.key` files.
- **GitHub PR path lock**: Rejects `..` path traversal and refuses writes into `.github/workflows/`.
- **Read-only MCP mode**: Pass `--read-only` or set `POSTZEBRA_READ_ONLY=1` to disable all write tools.

</details>

<details>
<summary><strong>PostZebra vs. heavy self-hosted schedulers</strong></summary>

| Dimension | PostZebra | Heavy Self-Hosted Stacks |
| :--- | :--- | :--- |
| **Runtime dependencies** | **`0` packages (Node 20+ native)** | 100+ packages |
| **Infrastructure required** | **None — runs via `npx`** | Docker + Postgres + Redis + queue workers |
| **Setup time** | **`< 10` seconds** | 30+ minutes + ongoing upgrades |
| **Agent safety guardrails** | **Built-in DLP, path locks & `--read-only`** | Prompt-only (risk of accidental live posts) |
| **Open-source license** | **MIT (permissive)** | AGPL-3.0 / closed source |

</details>

<details>
<summary><strong>ShowInAI Cloud (<code>--schedule</code> CLI &amp; Hosted Streamable HTTP MCP)</strong></summary>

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

Or connect directly to the hosted Streamable HTTP MCP endpoint ([integration guide](https://www.showinai.com/features/mcp-indexnow-integrations/)):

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
<summary><strong>MCP Tools, Agent Skill (<code>SKILL.md</code>) &amp; Development</strong></summary>

**Exposed stdio MCP tools** (`npx -y postzebra mcp`):

- `list_channels` — Inspect all supported local & cloud channels and configuration status.
- `validate_post` — Pre-flight check character limits, canonical URLs, tags, and DLP secret leaks.
- `publish_post` — Dry-run, publish immediately, or schedule (`scheduled_at`) across local or cloud targets *(disabled under `--read-only`)*.
- `get_cloud_status` — Inspect ShowInAI Cloud authentication state and hosted MCP endpoint.

**Agent Skill**: Drop [`SKILL.md`](./SKILL.md) into your Claude Code, OpenClaw, or Cursor skills directory so agents validate copy, split threads, and cross-post safely on command.

**Local development**:

```bash
npm install
npm run typecheck
npm test
```

</details>

---

<p align="center">
  MIT License &nbsp;·&nbsp; Built by <a href="https://www.showinai.com/">ShowInAI</a>
</p>
