import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const UPLOADS_DIR = path.join(process.cwd(), ".data", "uploads");

export function ensureUploadsDir() {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

export function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100);
}

export async function saveUploadedFile(
  file: File,
  allowedKind: "pdf" | "image"
): Promise<{ url: string; fileName: string; sizeLabel: string }> {
  ensureUploadsDir();

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (allowedKind === "pdf") {
    if (buffer.length > 20 * 1024 * 1024) {
      throw new Error("PDF dosyası 20 MB sınırını aşamaz.");
    }
    const header = buffer.subarray(0, 5).toString("ascii");
    if (header !== "%PDF-") {
      throw new Error("Geçersiz PDF dosyası (sadece gerçek PDF yüklenebilir).");
    }
  } else {
    if (buffer.length > 5 * 1024 * 1024) {
      throw new Error("Görsel dosyası 5 MB sınırını aşamaz.");
    }
    if (!file.type.startsWith("image/")) {
      throw new Error("Yalnızca görsel (PNG, JPG, WebP) dosyaları yüklenebilir.");
    }
  }

  const ext = path.extname(file.name) || (allowedKind === "pdf" ? ".pdf" : ".png");
  const safeBase = sanitizeFilename(path.basename(file.name, ext));
  const storedName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}-${safeBase}${ext}`;
  const fullPath = path.join(UPLOADS_DIR, storedName);

  fs.writeFileSync(fullPath, buffer);

  const kb = Math.max(1, Math.round(buffer.length / 1024));
  const sizeLabel = kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;

  return {
    url: `/api/uploads/${encodeURIComponent(storedName)}`,
    fileName: file.name,
    sizeLabel,
  };
}

export function readUploadedFile(storedName: string): { buffer: Buffer; mime: string } | null {
  const safe = path.basename(storedName);
  const fullPath = path.join(UPLOADS_DIR, safe);
  if (!fs.existsSync(fullPath)) return null;

  const ext = path.extname(safe).toLowerCase();
  const mimeMap: Record<string, string> = {
    ".pdf": "application/pdf",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
  };

  return {
    buffer: fs.readFileSync(fullPath),
    mime: mimeMap[ext] || "application/octet-stream",
  };
}
