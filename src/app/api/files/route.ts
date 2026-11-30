import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { listOwnFiles, uploadPdf } from "@/lib/db/files";
import { ForbiddenError } from "@/lib/auth/rbac";
import { recordAuditLog } from "@/lib/audit/logger";

/**
 * GET /api/files — kullanıcının kendi yüklediği dosyalar.
 */
export async function GET(req: NextRequest) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const profile = await getUserProfile(user.id);
  if (!profile) {
    return NextResponse.json({ error: "Kullanıcı profili bulunamadı." }, { status: 403 });
  }

  try {
    const files = await listOwnFiles({ userId: user.id, roles: profile.roles });
    return NextResponse.json({ files });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Dosyalar getirilemedi.";
    console.error("[Files] GET failed:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

/**
 * POST /api/files — PDF yükleme (multipart/form-data, `file` alanı).
 * Öğretmen veya SUPER_ADMIN + `can_send_pdf` izni.
 */
export async function POST(req: NextRequest) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const profile = await getUserProfile(user.id);
  if (!profile) {
    return NextResponse.json({ error: "Kullanıcı profili bulunamadı." }, { status: 403 });
  }

  if (!profile.roles.includes("TEACHER") && !profile.roles.includes("SUPER_ADMIN")) {
    return NextResponse.json(
      { error: "PDF yükleme yalnızca öğretmen ve yöneticilere açıktır." },
      { status: 403 }
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { error: "multipart/form-data gövdesi okunamadı." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "'file' alanında bir PDF gönderin." }, { status: 400 });
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const created = await uploadPdf(
      { userId: user.id, roles: profile.roles },
      {
        buffer,
        fileName: file.name || "document.pdf",
        mime: file.type || "application/pdf",
      }
    );

    await recordAuditLog({
      actorId: user.id,
      actorRole: profile.roles[0],
      action: "FILE_UPLOADED",
      targetType: "FILE",
      targetId: created.id,
      metadata: { size: created.size, sha256: created.sha256, kind: created.kind },
    });

    return NextResponse.json({ file: created }, { status: 201 });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const msg = err instanceof Error ? err.message : "Dosya yüklenemedi.";
    console.error("[Files] POST failed:", msg);
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
