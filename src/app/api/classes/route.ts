import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { createClass, listClasses } from "@/lib/db/classes";
import { createClassSchema, listClassesQuerySchema } from "@/lib/classes/validation";
import { recordAuditLog } from "@/lib/audit/logger";

/**
 * GET /api/classes
 * Aktörün kapsamına göre sınıfları listeler (öğretmen: atandığı, öğrenci: kayıtlı,
 * SUPER_ADMIN: tümü). Filtreler: status, level, q, limit, offset.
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

  const parsed = listClassesQuerySchema.safeParse(
    Object.fromEntries(req.nextUrl.searchParams.entries())
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    const { classes, total } = await listClasses(
      { userId: user.id, roles: profile.roles },
      parsed.data
    );

    return NextResponse.json({
      classes,
      total,
      limit: parsed.data.limit,
      offset: parsed.data.offset,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Sınıflar listelenemedi.";
    console.error("[Classes] GET failed:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

/**
 * POST /api/classes
 * Sınıf oluşturur (TEACHER veya SUPER_ADMIN).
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
      { error: "Sınıf oluşturma yetkiniz bulunmamaktadır." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek gövdesi." }, { status: 400 });
  }

  const parsed = createClassSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Doğrulama hatası", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  try {
    const created = await createClass(
      { userId: user.id, roles: profile.roles },
      parsed.data
    );

    await recordAuditLog({
      actorId: user.id,
      actorRole: profile.roles[0],
      action: "CLASS_CREATED",
      targetType: "CLASS",
      targetId: created.id,
      metadata: { name: created.name, level: created.level },
    });

    return NextResponse.json({ class: created }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Sınıf oluşturulamadı.";
    console.error("[Classes] POST failed:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
