# PostZebra

**Open-source multi-platform publishing CLI & MCP server for AI agents** (Claude Code, OpenClaw, Cursor, Codex, ChatGPT) — built by [ShowInAI](https://www.showinai.com/features/agent-multi-platform-publishing/).

Publish across blogs, CMS, social networks, and developer communities from one command or MCP tool call. **Zero runtime dependencies. Zero database. Zero Docker.**

- **Website & Docs**: [postzebra.com](https://postzebra.com)
- **Cloud Managed OAuth (25+ Channels + 48h Live Proof)**: [ShowInAI Agent Publishing](https://www.showinai.com/features/agent-multi-platform-publishing/)

---

## 30-Second Quickstart

```bash
# 1. Inspect available local & cloud channels
npx -y postzebra channels

# 2. Validate title, tags, canonical URL & char limits
npx -y postzebra validate \
  --channels devto,bluesky,wordpress \
  --title "Shipping Our Q1 Benchmark" \
  --body ./post.md

# 3. Publish locally with your own API keys (free forever)
export DEVTO_API_KEY="your_key"
export BLUESKY_HANDLE="you.bsky.social"
export BLUESKY_APP_PASSWORD="your_app_password"

npx -y postzebra publish \
  --channels devto,bluesky \
  --title "Shipping Our Q1 Benchmark" \
  --body ./post.md \
  --tags ai,devtools
```

---

## Connect to Claude Code, OpenClaw & Cursor (MCP)

### Option 1: Local Stdio MCP (Free BYO-Key Mode — 9 Channels)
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

### Option 2: Hosted ShowInAI Cloud (25+ Managed OAuth Channels)
Skip developer app reviews on X, LinkedIn, YouTube, Instagram, Threads, Shopify, and Webflow:

```bash
npx -y postzebra login --token ac_live_showinai_...
npx -y postzebra publish --channels x,linkedin,wordpress,youtube --title "Launch" --body ./post.md --mode cloud
```

Or plug our Streamable HTTP MCP endpoint straight into Claude Code / OpenClaw / Cursor:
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

## Local Open-Source vs. ShowInAI Cloud

| Capability | PostZebra Local (MIT · Free) | ShowInAI Cloud |
| :--- | :--- | :--- |
| **Setup** | `npx -y postzebra` (zero DB/Docker) | 1-click OAuth, zero developer apps |
| **Developer & CMS APIs** | Dev.to, Hashnode, Ghost, WordPress, GitHub PR | + Shopify, Webflow, HubSpot |
| **Social & Community** | Bluesky, Mastodon, Discord, Telegram | + X, LinkedIn, Threads, Instagram, Facebook, Pinterest, Reddit, Tumblr |
| **Video, Podcasts & No-API** | — | YouTube, Vimeo, Spotify/Apple Podcasts, Medium & Substack sandboxes |
| **Content Factory** | Bring your own copy/files | Multi-modal articles, graphics, podcasts & walkthrough videos from a URL |
| **Post-Publish Proof** | Immediate API response | 48-hour anonymous live link checks + AI search citation & GA4 attribution |

---

## Environment Variables (Local BYO-Key Mode)

| Platform ID | Required Environment Variables |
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

---

## Agent Skill (`SKILL.md`)

Drop [`SKILL.md`](./SKILL.md) into your Claude Code, OpenClaw, or Cursor skills directory so your agent automatically validates and cross-posts on command.

---

## Development & Tests

```bash
npm install
npm run typecheck
npm test
```

## License

MIT — Built by [ShowInAI](https://www.showinai.com).
