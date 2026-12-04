import { NextResponse, type NextRequest } from "next/server";
import crypto from "node:crypto";
import {
  getDbClient,
  getSessionPlatformUser,
  hasServiceRoleKey,
  logPlatformActivity,
} from "@/lib/supabase/platform-db";

const MAX_PDF_BYTES = 20 * 1024 * 1024;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const BUCKET_NAME = "platform-uploads";

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 90);
}

function detectImageMimeByMagic(buf: Buffer): string | null {
  if (buf.byteLength < 12) return null;
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return "image/png";
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  // GIF: GIF8
  if (buf.subarray(0, 4).toString("ascii") === "GIF8") {
    return "image/gif";
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

export async function POST(req: NextRequest) {
  const user = await getSessionPlatformUser();
  if (!user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Geçersiz dosya formu." }, { status: 400 });
  }

  const file = formData.get("file");
  const kind = String(formData.get("kind") || "image");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Yüklenecek dosya seçilmedi." }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  let verifiedContentType = "application/pdf";

  if (kind === "pdf") {
    if (buffer.byteLength > MAX_PDF_BYTES) {
      return NextResponse.json({ error: "PDF dosyası 20MB sınırını aşıyor." }, { status: 413 });
    }
    const header = buffer.subarray(0, 5).toString("ascii");
    if (header !== "%PDF-") {
      return NextResponse.json(
        { error: "Yalnızca geçerli PDF (%PDF-) dosyaları yüklenebilir." },
        { status: 415 }
      );
    }
  } else {
    if (buffer.byteLength > MAX_IMAGE_BYTES) {
      return NextResponse.json({ error: "Görsel dosyası 5MB sınırını aşıyor." }, { status: 413 });
    }
    const detectedImageMime = detectImageMimeByMagic(buffer);
    if (!detectedImageMime) {
      return NextResponse.json(
        { error: "Yalnızca geçerli PNG, JPEG, WEBP veya GIF görselleri yüklenebilir." },
        { status: 415 }
      );
    }
    verifiedContentType = detectedImageMime;
  }

  const db = getDbClient();

  if (hasServiceRoleKey()) {
    await db.storage
      .createBucket(BUCKET_NAME, {
        public: true,
        fileSizeLimit: MAX_PDF_BYTES,
      })
      .catch(() => null);
  }

  const folder = kind === "pdf" ? "materials" : "images";
  const safeOriginal = sanitizeFileName(
    file.name || (kind === "pdf" ? "document.pdf" : "image.png")
  );
  const storagePath = `${folder}/${user.id}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeOriginal}`;

  const { error: uploadErr } = await db.storage.from(BUCKET_NAME).upload(storagePath, buffer, {
    contentType: verifiedContentType,
    upsert: false,
  });

  if (uploadErr) {
    console.error("[Uploads] Supabase storage error:", uploadErr.message);
    return NextResponse.json(
      { error: "Dosya depolama yüklemesi sırasında bir hata oluştu." },
      { status: 500 }
    );
  }

  const { data: pub } = db.storage.from(BUCKET_NAME).getPublicUrl(storagePath);

  await logPlatformActivity({
    user,
    eventType: kind === "pdf" ? "PDF_UPLOADED" : "IMAGE_UPLOADED",
    details: `Supabase Storage'a yüklendi: ${safeOriginal}`,
  });

  return NextResponse.json(
    {
      ok: true,
      url: pub.publicUrl,
      fileName: safeOriginal,
      originalName: safeOriginal,
      size: buffer.byteLength,
    },
    { status: 201 }
  );
}
