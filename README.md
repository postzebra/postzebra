<p align="center">
  <a href="https://postzebra.com/">
    <img src="https://postzebra.com/og-image.png" alt="PostZebra — Multi-Platform Publishing CLI & MCP Server for AI Agents" width="100%" />
  </a>
</p>

<h1 align="center">PostZebra</h1>

<p align="center">
  <strong>Open-source multi-platform publishing CLI &amp; MCP server for AI agents.</strong><br />
  Publish from Claude Code, OpenClaw, or Cursor across developer blogs, CMS, and social channels — zero runtime dependencies.
</p>

<p align="center">
  <a href="https://postzebra.com/">Website</a> &nbsp;·&nbsp;
  <a href="https://www.showinai.com/features/agent-multi-platform-publishing/">ShowInAI Cloud (25+ OAuth)</a> &nbsp;·&nbsp;
  <a href="https://www.showinai.com/features/mcp-indexnow-integrations/">Hosted MCP</a> &nbsp;·&nbsp;
  <a href="./SKILL.md">SKILL.md</a> &nbsp;·&nbsp;
  <a href="https://postzebra.com/llms.txt">llms.txt</a>
</p>

---

## Quickstart

```bash
# Inspect local BYO-Key & ShowInAI Cloud channels
npx -y postzebra channels

# Validate titles, tags, canonical URLs & platform limits
npx -y postzebra validate --channels devto,bluesky --title "Launch" --body ./post.md

# Publish across channels in one command (free local mode)
npx -y postzebra publish --channels devto,bluesky --title "Launch" --body ./post.md --tags ai,devtools
```

---

## MCP Setup (Claude Code, OpenClaw & Cursor)

### Local Stdio MCP (MIT · Free · 9 Channels)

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

### ShowInAI Cloud Managed OAuth (25+ Channels)

Skip developer app reviews on X, LinkedIn, YouTube, Instagram, Threads, Shopify, and Webflow:

```bash
npx -y postzebra login --token ac_live_showinai_...
npx -y postzebra publish --channels x,linkedin,wordpress,youtube --title "Launch" --body ./post.md --mode cloud
```

Or connect any MCP client directly to the hosted Streamable HTTP endpoint ([docs](https://www.showinai.com/features/mcp-indexnow-integrations/)):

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

## Supported Platforms: Local vs. ShowInAI Cloud

| Category | PostZebra Local (MIT · Free) | [ShowInAI Cloud](https://www.showinai.com/features/agent-multi-platform-publishing/) |
| :--- | :--- | :--- |
| **Setup** | `npx -y postzebra` (zero DB/Docker) | 1-click OAuth, zero developer apps |
| **Blogs & CMS** | Dev.to, Hashnode, Ghost, WordPress, GitHub PR | + Shopify, Webflow, HubSpot, Medium, Substack |
| **Social & Community** | Bluesky, Mastodon, Discord, Telegram | + X, LinkedIn, Threads, Instagram, Facebook, Pinterest, Reddit, Tumblr |
| **Video & Podcasts** | — | YouTube, Vimeo, Spotify & Apple Podcasts |
| **Verification & GEO** | Immediate API response | 48-hour live URL verification + AI citation & GA4 traffic attribution |

---

## Agent Skill (`SKILL.md`)

Drop [`SKILL.md`](./SKILL.md) into your Claude Code, OpenClaw, or Cursor skills directory so agents validate copy, split threads, and cross-post on command.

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

---

## ShowInAI Ecosystem

- **[PostZebra](https://postzebra.com/)** — Official homepage, CLI quickstart, and [`llms.txt`](https://postzebra.com/llms.txt)
- **[ShowInAI](https://www.showinai.com/)** — AI Search Visibility (GEO), Content Studio & Omnichannel Distribution
- **[Agent Multi-Platform Publishing](https://www.showinai.com/features/agent-multi-platform-publishing/)** — 25+ managed OAuth channels, approval gates, and 48-hour live verification
- **[Hosted MCP & REST API](https://www.showinai.com/features/mcp-indexnow-integrations/)** — Live AI citations, GA4 AI referrals, and cloud publishing tools over OAuth 2.1

---

## Development

```bash
npm install
npm run typecheck
npm test
```

## License

MIT — Built by [ShowInAI](https://www.showinai.com/).
