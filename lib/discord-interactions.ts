import nacl from "tweetnacl";

/** Verify Discord interaction signature (Ed25519). */
export function verifyDiscordInteraction(
  publicKeyHex: string,
  signatureHex: string,
  timestamp: string,
  rawBody: string,
): boolean {
  try {
    const message = Buffer.from(timestamp + rawBody);
    const signature = Buffer.from(signatureHex, "hex");
    const publicKey = Buffer.from(publicKeyHex, "hex");
    if (signature.length !== 64 || publicKey.length !== 32) return false;
    return nacl.sign.detached.verify(message, signature, publicKey);
  } catch {
    return false;
  }
}

export const InteractionType = {
  PING: 1,
  APPLICATION_COMMAND: 2,
  MESSAGE_COMPONENT: 3,
  APPLICATION_COMMAND_AUTOCOMPLETE: 4,
  MODAL_SUBMIT: 5,
} as const;

export const InteractionResponseType = {
  PONG: 1,
  CHANNEL_MESSAGE_WITH_SOURCE: 4,
  DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE: 5,
  DEFERRED_UPDATE_MESSAGE: 6,
  UPDATE_MESSAGE: 7,
} as const;

export const MessageFlags = {
  EPHEMERAL: 1 << 6,
} as const;

export type DiscordInteraction = {
  id: string;
  application_id: string;
  type: number;
  token: string;
  guild_id?: string;
  channel_id?: string;
  data?: {
    custom_id?: string;
    component_type?: number;
    values?: string[];
  };
  member?: {
    roles: string[];
    nick?: string | null;
    user?: {
      id: string;
      username: string;
      global_name?: string | null;
    };
  };
  user?: {
    id: string;
    username: string;
    global_name?: string | null;
  };
  message?: {
    id: string;
    channel_id: string;
  };
};
