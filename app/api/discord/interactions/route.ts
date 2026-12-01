import { after, NextResponse } from "next/server";
import { getInteractionVerifyKey } from "@/lib/discord";
import { handleDiscordInteraction } from "@/lib/discord-interaction-handler";
import {
  verifyDiscordInteraction,
  type DiscordInteraction,
} from "@/lib/discord-interactions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

function jsonResponse(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

/**
 * Discord Interactions Endpoint (optional while the PC gateway bot is running).
 *
 * Prefer the local gateway process (`npm run bot:pc`) for now — clear the
 * Interactions Endpoint URL in the Discord Developer Portal so Discord delivers
 * button clicks over the Gateway instead of this HTTP URL.
 */
export async function POST(req: Request) {
  const signature = req.headers.get("x-signature-ed25519") || "";
  const timestamp = req.headers.get("x-signature-timestamp") || "";
  const rawBody = await req.text();

  const publicKey = await getInteractionVerifyKey();
  if (!publicKey) {
    return jsonResponse({ error: "Discord verify key unavailable" }, 503);
  }

  if (!verifyDiscordInteraction(publicKey, signature, timestamp, rawBody)) {
    return jsonResponse({ error: "Invalid request signature" }, 401);
  }

  let interaction: DiscordInteraction;
  try {
    interaction = JSON.parse(rawBody) as DiscordInteraction;
  } catch {
    return jsonResponse({ error: "Invalid JSON" }, 400);
  }

  const handled = await handleDiscordInteraction(interaction);
  if (handled.after) {
    after(() => {
      void Promise.resolve(handled.after?.());
    });
  }
  return jsonResponse(handled.reply);
}
