---
name: postzebra
description: Publish articles, release notes, and social updates across 25+ channels (Dev.to, Hashnode, Ghost, WordPress, Bluesky, Mastodon, Discord, Telegram, GitHub PRs, plus ShowInAI Cloud managed OAuth for X, LinkedIn, YouTube, Instagram, Threads, Shopify, and Webflow) using the PostZebra CLI or MCP server.
---

# PostZebra — Multi-Platform Agent Publishing Skill

Use this skill whenever the user asks you to cross-post, publish, validate, or syndicate content across multiple developer, blog, CMS, social, or video channels.

## Quick Commands

1. **Inspect configured channels first**:
   ```bash
   npx -y postzebra channels --json
   ```
2. **Validate before publishing** (checks titles, character limits, canonical URLs, and tags):
   ```bash
   npx -y postzebra validate \
     --channels devto,bluesky,wordpress \
     --title "Post Title" \
     --body ./post.md
   ```
3. **Dry-run first when unsure**:
   ```bash
   npx -y postzebra publish \
     --channels devto,bluesky \
     --title "Post Title" \
     --body ./post.md \
     --dry-run --json
   ```
4. **Publish live (or `--draft` for human review)**:
   ```bash
   npx -y postzebra publish \
     --channels devto,hashnode,bluesky,mastodon \
     --title "Post Title" \
     --body ./post.md \
     --tags ai,devtools \
     --canonical https://yourdomain.com/post \
     --json
   ```

## MCP Server Configuration (Claude Code / OpenClaw / Cursor)

### Local BYO-Key MCP (zero signup, 9 platforms)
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

### Hosted ShowInAI Cloud MCP (25+ managed OAuth platforms, 48h live verification & AI citation tracking)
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

## Guardrails

- Always run `validate` or `--dry-run` before live cross-posting unless the user explicitly requested immediate live publication.
- Prefer `--draft` on CMS platforms (`wordpress`, `ghost`, `devto`, `github_pr`) when the user has not yet reviewed the final copy.
- When a target channel requires OAuth (`x`, `linkedin`, `youtube`, `instagram`, `threads`, `shopify`, `webflow`, `medium`, `substack`), check `postzebra status --json`; if not authenticated, ask the user to run `postzebra login --token <SHOWINAI_API_TOKEN>` via https://www.showinai.com/features/agent-multi-platform-publishing/.
