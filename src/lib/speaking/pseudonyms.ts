import crypto from "crypto";

const ADJECTIVES = [
  "Swift",
  "Bright",
  "Calm",
  "Brave",
  "Clever",
  "Sunny",
  "Kind",
  "Lively",
  "Curious",
  "Steady",
];

const ANIMALS = [
  "Fox",
  "Owl",
  "Dolphin",
  "Falcon",
  "Panda",
  "Otter",
  "Sparrow",
  "Lynx",
  "Koala",
  "Robin",
];

/**
 * Generates a deterministic yet privacy-preserving pseudonym for a student inside a specific room (T-0085).
 * Same user gets different pseudonyms across different rooms so cross-room tracking is prevented.
 */
export function generateRoomPseudonym(roomId: string, userId: string): string {
  const hash = crypto
    .createHash("sha256")
    .update(`${roomId}:${userId}:langroom-anon-v1`)
    .digest();
  const adj = ADJECTIVES[hash[0] % ADJECTIVES.length];
  const animal = ANIMALS[hash[1] % ANIMALS.length];
  const num = (hash[2] % 89) + 10;
  return `${adj} ${animal} #${num}`;
}
