/**
 * Transparent persistence helpers for live meeting links & passcodes so Speaking Club
 * and Events work seamlessly even before optional SQL ALTER TABLE columns exist.
 */

const ROOM_META_PREFIX = "<!--LR_META:";
const ROOM_META_REGEX = /\n?<!--LR_META:(\{[\s\S]*?\})-->/;

const EVENT_PASS_REGEX = /\n?<!--LR_PASS:(\{[\s\S]*?\})-->/;

export function encodeRoomTopicMeta(
  cleanTopic: string,
  meetingUrl: string | null,
  meetingPasscode: string | null
): string {
  const base = cleanTopic.replace(ROOM_META_REGEX, "").trim();
  if (!meetingUrl && !meetingPasscode) return base;
  const payload = JSON.stringify({
    ...(meetingUrl ? { u: meetingUrl } : {}),
    ...(meetingPasscode ? { p: meetingPasscode } : {}),
  });
  return `${base}\n${ROOM_META_PREFIX}${payload}-->`;
}

export function parseRoomTopicMeta(
  rawTopic: string,
  columnUrl?: unknown,
  columnPasscode?: unknown
): {
  topic: string;
  meetingUrl: string | null;
  meetingPasscode: string | null;
} {
  let encodedUrl: string | null = null;
  let encodedPass: string | null = null;

  const match = rawTopic.match(ROOM_META_REGEX);
  if (match?.[1]) {
    try {
      const parsed = JSON.parse(match[1]) as { u?: string; p?: string };
      if (parsed.u) encodedUrl = String(parsed.u);
      if (parsed.p) encodedPass = String(parsed.p);
    } catch {
      // Ignore malformed marker
    }
  }

  return {
    topic: rawTopic.replace(ROOM_META_REGEX, "").trim(),
    meetingUrl: columnUrl ? String(columnUrl) : encodedUrl,
    meetingPasscode: columnPasscode ? String(columnPasscode) : encodedPass,
  };
}

export function encodeEventDescMeta(cleanDesc: string, passcode: string | null): string {
  const base = cleanDesc.replace(EVENT_PASS_REGEX, "").trim();
  if (!passcode) return base;
  return `${base}\n<!--LR_PASS:${JSON.stringify({ p: passcode })}-->`;
}

export function parseEventDescMeta(
  rawDesc: string,
  columnPasscode?: unknown
): {
  description: string;
  meetingPasscode: string | null;
} {
  let encodedPass: string | null = null;
  const match = rawDesc.match(EVENT_PASS_REGEX);
  if (match?.[1]) {
    try {
      const parsed = JSON.parse(match[1]) as { p?: string };
      if (parsed.p) encodedPass = String(parsed.p);
    } catch {
      // Ignore malformed marker
    }
  }

  return {
    description: rawDesc.replace(EVENT_PASS_REGEX, "").trim(),
    meetingPasscode: columnPasscode ? String(columnPasscode) : encodedPass,
  };
}

export function isMissingColumnError(message: string): boolean {
  const low = message.toLowerCase();
  return (
    low.includes("meeting_url") ||
    low.includes("meeting_passcode") ||
    low.includes("schema cache") ||
    low.includes("column")
  );
}
