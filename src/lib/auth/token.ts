/**
 * Davetiye / kayıt token yardımcıları.
 * Token'lar veritabanında SHA-256 hash'iyle saklanır (plain token asla durdurulmaz).
 */
import { createHash, randomBytes } from "crypto";

/**
 * Ham token'ın SHA-256 hash'ini döner.
 */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Güvenli, URL-dostu rastgele token üretir (varsayılan 32 byte = 43 char base64url).
 */
export function generateToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/**
 * Verilen token ile saklanan hash'i zamanlama-hassası olmayan şekilde karşılaştırır.
 */
export function compareToken(token: string, hash: string): boolean {
  const computed = hashToken(token);
  if (computed.length !== hash.length) {
    return false;
  }
  let result = 0;
  for (let i = 0; i < computed.length; i++) {
    result |= computed.charCodeAt(i) ^ hash.charCodeAt(i);
  }
  return result === 0;
}
