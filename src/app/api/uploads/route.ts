import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser, isStaff, logActivity } from "@/lib/auth/local-auth";
import { saveUploadedFile } from "@/lib/uploads";

/**
 * POST /api/uploads
 * Real multipart file upload:
 * - kind=pdf: TEACHER / SUPER_ADMIN only (PDF magic-bytes validated, max 20 MB)
 * - kind=image: Avatar (any user) or Event Cover (TEACHER / SUPER_ADMIN), max 5 MB
 */
export async function POST(req: NextRequest) {
  const user = getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Dosya verisi okunamadı." }, { status: 400 });
  }

  const file = formData.get("file");
  const kindRaw = String(formData.get("kind") || "pdf");
  const kind = kindRaw === "image" ? "image" : "pdf";

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Dosya alanı zorunludur." }, { status: 422 });
  }

  if (kind === "pdf" && !isStaff(user)) {
    return NextResponse.json(
      { error: "PDF yükleme yetkisi yalnızca öğretmen ve yöneticilere aittir." },
      { status: 403 }
    );
  }

  try {
    const saved = await saveUploadedFile(file, kind);
    logActivity({
      user,
      eventType: kind === "pdf" ? "PDF_UPLOADED" : "IMAGE_UPLOADED",
      details: `${saved.fileName} (${saved.sizeLabel}) yüklendi`,
    });
    return NextResponse.json(saved, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Dosya yüklenemedi.";
    return NextResponse.json({ error: msg }, { status: 422 });
  }
}
