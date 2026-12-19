import type { AdapterContext, ChannelAdapter, PlatformDescriptor, PublishRequest, PublishResult } from "../types.js";
import { formatShortSocialBody } from "../validator.js";

const DESCRIPTOR: PlatformDescriptor = {
  id: "telegram",
  name: "Telegram Channel / Chat",
  category: "community",
  execution: "local_or_cloud",
  maxChars: 4096,
  requiresTitle: false,
  envVars: ["TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID"],
  notes: "Create a bot via @BotFather, add it as admin to your channel, and set TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID.",
};

export class TelegramAdapter implements ChannelAdapter {
  readonly descriptor = DESCRIPTOR;

  isConfigured(env: Record<string, string | undefined>): boolean {
    return Boolean(env.TELEGRAM_BOT_TOKEN?.trim() && env.TELEGRAM_CHAT_ID?.trim());
  }

  async publish(req: PublishRequest, ctx: AdapterContext): Promise<PublishResult> {
    const token = ctx.env.TELEGRAM_BOT_TOKEN?.trim();
    const chatId = ctx.env.TELEGRAM_CHAT_ID?.trim();
    if (!token || !chatId) {
      return {
        platform: "telegram",
        mode: "local",
        ok: false,
        status: "error",
        error: "Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID",
        hint: DESCRIPTOR.notes,
      };
    }

    const res = await ctx.fetchImpl(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: formatShortSocialBody(req, 4096),
      }),
    });

    if (!res.ok) {
      const text = (await res.text()).slice(0, 300);
      return {
        platform: "telegram",
        mode: "local",
        ok: false,
        status: "error",
        error: `Telegram HTTP ${res.status}: ${text}`,
      };
    }

    const data = (await res.json()) as {
      ok?: boolean;
      result?: { message_id?: number; chat?: { username?: string } };
      description?: string;
    };
    if (!data.ok) {
      return {
        platform: "telegram",
        mode: "local",
        ok: false,
        status: "error",
        error: data.description ?? "Telegram API returned ok=false",
      };
    }
    const msgId = data.result?.message_id;
    const uname = data.result?.chat?.username;
    return {
      platform: "telegram",
      mode: "local",
      ok: true,
      id: msgId !== undefined ? String(msgId) : undefined,
      url: uname && msgId ? `https://t.me/${uname}/${msgId}` : undefined,
      status: "published",
    };
  }
}
