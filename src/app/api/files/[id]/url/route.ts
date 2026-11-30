import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getUserProfile } from "@/lib/db/profiles";
import { FileNotFoundError, getFileDownloadUrl } from "@/lib/db/files";
import { ForbiddenError } from "@/lib/auth/rbac";
import { ACTIVITY_EVENT_TYPES, trackActivityEvent } from "@/lib/telemetry/events";

interface RouteParams {
  params: {
    id: string;
  };
}

/**
 * GET /api/files/[id]/url
 * Kısa ömürlü (60 sn) imzalı indirme bağlantısı üretir.
 * Yetki: dosya sahibi, SUPER_ADMIN veya paylaşıldığı konuşmanın üyesi.
 */
export async function GET(req: NextRequest, { params }: RouteParams) {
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
    const download = await getFileDownloadUrl({ userId: user.id, roles: profile.roles }, params.id);

    await trackActivityEvent({
      userId: user.id,
      eventType: ACTIVITY_EVENT_TYPES.PDF_DOWNLOADED,
      entityType: "FILE",
      entityId: params.id,
      payload: { size: download.file.size },
    });

    return NextResponse.json(download);
  } catch (err: unknown) {
    if (err instanceof FileNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const msg = err instanceof Error ? err.message : "İndirme bağlantısı oluşturulamadı.";
    console.error("[Files] signed url failed:", msg);
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
