// Discord bot API helpers for the approval flow.
// Used by:
//   - /api/season-dates POST → sendBotMessage() to post a pending entry with action buttons
//   - /api/season-dates DELETE → editBotMessage() to disarm that message when the
//     submitter withdraws, so the admin can't click Approve on a dead submission
//   - /api/discord/interactions POST → verifyInteractionSignature() to authenticate the button click
//
// Required env vars:
//   DISCORD_BOT_TOKEN       — bot user token (Bot Token, NOT a webhook URL)
//   DISCORD_PUBLIC_KEY      — Application Public Key, hex (used to verify Ed25519 signatures)
//   DISCORD_APPROVAL_CHANNEL_ID — channel where approval messages are posted

const DISCORD_API = "https://discord.com/api/v10";

function logDiscord(context: string, extra: Record<string, unknown>) {
  console.error(JSON.stringify({ level: "error", context, ...extra }));
}

/** Bot token + channel, or null (with a log) when either env var is missing. */
function botEnv(context: string): { token: string; channel: string } | null {
  const token = process.env.DISCORD_BOT_TOKEN;
  const channel = process.env.DISCORD_APPROVAL_CHANNEL_ID;
  if (token && channel) return { token, channel };

  const missing = [
    !token && "DISCORD_BOT_TOKEN",
    !channel && "DISCORD_APPROVAL_CHANNEL_ID",
  ]
    .filter(Boolean)
    .join(", ");
  logDiscord(context, { message: `Missing env: ${missing}.` });
  return null;
}

export type ButtonStyle = 1 | 2 | 3 | 4 | 5;

export interface Button {
  type: 2;
  style: ButtonStyle;
  label: string;
  custom_id?: string;
  url?: string;
  emoji?: { name?: string; id?: string };
}

export interface ActionRow {
  type: 1;
  components: Button[];
}

export interface BotMessage {
  content?: string;
  components?: ActionRow[];
}

/** Posts a message via the Bot API. Returns the new message ID, or null on failure. */
export async function sendBotMessage(
  message: BotMessage,
): Promise<string | null> {
  const env = botEnv("discord.sendBotMessage");
  if (!env) return null;

  try {
    const res = await fetch(`${DISCORD_API}/channels/${env.channel}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bot ${env.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(message),
    });

    if (!res.ok) {
      logDiscord("discord.sendBotMessage", {
        status: res.status,
        body: await res.text(),
      });
      return null;
    }

    const data = (await res.json()) as { id?: string };
    return data.id ?? null;
  } catch (error) {
    // Never let a Discord outage fail the caller's request — the submission
    // row is already committed by the time we post.
    logDiscord("discord.sendBotMessage", {
      message: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

/**
 * Reads back the content of a message the bot posted. Needs the bot to hold
 * READ_MESSAGE_HISTORY in the channel; returns null if it doesn't (callers are
 * expected to degrade rather than fail).
 */
export async function getBotMessageContent(
  messageId: string,
): Promise<string | null> {
  const env = botEnv("discord.getBotMessageContent");
  if (!env) return null;

  try {
    const res = await fetch(
      `${DISCORD_API}/channels/${env.channel}/messages/${messageId}`,
      { headers: { Authorization: `Bot ${env.token}` } },
    );

    if (!res.ok) {
      logDiscord("discord.getBotMessageContent", {
        messageId,
        status: res.status,
        body: await res.text(),
      });
      return null;
    }

    const data = (await res.json()) as { content?: string };
    return data.content ?? null;
  } catch (error) {
    logDiscord("discord.getBotMessageContent", {
      messageId,
      message: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

/**
 * Edits a message the bot posted. Only the fields present in `message` are
 * touched, so `{ components: [] }` strips the buttons and leaves the body
 * alone. Returns true on success.
 */
export async function editBotMessage(
  messageId: string,
  message: BotMessage,
): Promise<boolean> {
  const env = botEnv("discord.editBotMessage");
  if (!env) return false;

  try {
    const res = await fetch(
      `${DISCORD_API}/channels/${env.channel}/messages/${messageId}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bot ${env.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(message),
      },
    );

    if (!res.ok) {
      logDiscord("discord.editBotMessage", {
        messageId,
        status: res.status,
        body: await res.text(),
      });
      return false;
    }

    return true;
  } catch (error) {
    logDiscord("discord.editBotMessage", {
      messageId,
      message: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
}

const STATUS_ICON: Record<string, string> = {
  approved: "✅",
  rejected: "❌",
  withdrawn: "🚫",
};

/**
 * The verdict footer appended to an approval message once the submission is
 * resolved. Shared so the Discord button path and the submitter-withdraw path
 * stamp messages identically.
 */
export function statusLine(
  status: string,
  actor: string | null,
  isoTimestamp: string,
  terraceName: string,
): string {
  const icon = STATUS_ICON[status] ?? "•";
  const verb = status.charAt(0).toUpperCase() + status.slice(1);
  const stamp = isoTimestamp.replace("T", " ").slice(0, 16);
  return `${icon} **${verb}**${actor ? ` by ${actor}` : ""} — ${terraceName} _(${stamp} UTC)_`;
}

/** Verifies an Ed25519 signature on a Discord interaction request. */
export async function verifyInteractionSignature(
  signature: string,
  timestamp: string,
  body: string,
): Promise<boolean> {
  const publicKey = process.env.DISCORD_PUBLIC_KEY;
  if (!publicKey) return false;

  try {
    const sigBytes = hexToBytes(signature);
    const keyBytes = hexToBytes(publicKey);

    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      keyBytes,
      { name: "Ed25519" },
      false,
      ["verify"],
    );

    const data = new TextEncoder().encode(timestamp + body);
    return await crypto.subtle.verify("Ed25519", cryptoKey, sigBytes, data);
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        context: "discord.verifyInteractionSignature",
        message: error instanceof Error ? error.message : String(error),
      }),
    );
    return false;
  }
}

// Allocates an ArrayBuffer-backed Uint8Array so the result satisfies the
// BufferSource overload that crypto.subtle.{importKey,verify} expect under
// strict TypeScript (which excludes SharedArrayBuffer-backed views).
function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const matches = hex.match(/.{1,2}/g) ?? [];
  const buf = new ArrayBuffer(matches.length);
  const view = new Uint8Array(buf);
  for (let i = 0; i < matches.length; i++) {
    view[i] = parseInt(matches[i], 16);
  }
  return view;
}
