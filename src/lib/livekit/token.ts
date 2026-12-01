import crypto from "crypto";

/**
 * LiveKit Cloud configuration & JWT Access Token generator (T-0080).
 * Implements LiveKit's standard HS256 JWT grant specification without external binary dependencies.
 */

export interface LiveKitGrant {
  roomJoin?: boolean;
  room?: string;
  canPublish?: boolean;
  canSubscribe?: boolean;
  canPublishData?: boolean;
  roomAdmin?: boolean;
}

export interface LiveKitTokenOptions {
  identity: string;
  name?: string;
  metadata?: string;
  ttlSeconds?: number;
  grants: LiveKitGrant;
}

export function getLiveKitConfig() {
  return {
    url: process.env.NEXT_PUBLIC_LIVEKIT_URL || "wss://demo.livekit.cloud",
    apiKey: process.env.LIVEKIT_API_KEY || "devkey",
    apiSecret: process.env.LIVEKIT_API_SECRET || "secret-placeholder-minimum-32-chars-langroom",
    isConfigured: Boolean(
      process.env.NEXT_PUBLIC_LIVEKIT_URL &&
        process.env.LIVEKIT_API_KEY &&
        process.env.LIVEKIT_API_SECRET
    ),
  };
}

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Generates a LiveKit-compatible HS256 JWT token for WebRTC SFU room connection.
 */
export function createLiveKitAccessToken(options: LiveKitTokenOptions): string {
  const { apiKey, apiSecret } = getLiveKitConfig();
  const now = Math.floor(Date.now() / 1000);
  const exp = now + (options.ttlSeconds ?? 3600);

  const header = { alg: "HS256", typ: "JWT" };
  const payload = {
    iss: apiKey,
    sub: options.identity,
    name: options.name || options.identity,
    metadata: options.metadata,
    nbf: now - 5,
    iat: now,
    exp,
    jti: crypto.randomUUID(),
    video: {
      roomJoin: options.grants.roomJoin ?? true,
      room: options.grants.room,
      canPublish: options.grants.canPublish ?? true,
      canSubscribe: options.grants.canSubscribe ?? true,
      canPublishData: options.grants.canPublishData ?? true,
      roomAdmin: options.grants.roomAdmin ?? false,
    },
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;

  const signature = crypto
    .createHmac("sha256", apiSecret)
    .update(signingInput)
    .digest();

  return `${signingInput}.${base64UrlEncode(signature)}`;
}
