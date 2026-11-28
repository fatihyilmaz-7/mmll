/**
 * Davetiye-tabanlı kayıt API (POST /api/auth/register).
 *
 * Akış (Master Spesifikasyon §3.1 + ADR-002):
 *   1. Davetiye token'ı doğrulanır (var, süresi dolmamış, kullanılmamış).
 *   2. enable_signup = false olduğu için auth kullanıcısı admin client ile oluşturulur.
 *   3. public.users, user_roles ve öğrenci/öğretmen profili eklenir.
 *   4. Davetiye kullanılmış olarak işaretlenir.
 *
 * Dönen kodlar: 201 (başarılı), 400 (sunucu/veri hatası), 403 (geçersiz/dolu/süresi dolmuş token),
 * 422 (doğrulama hatası).
 *
 * Not: `Database` tipleri manuel yazıldığından Supabase JS tip derivation'ı
 * `never` döndürüyor; migration'lar çalıştırıldıktan sonra strict tipe dönülmelidir.
 */
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { AUTH_CONFIG } from "@/lib/auth/config";
import { hashToken } from "@/lib/auth/token";

const registerSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Geçerli bir e-posta adresi giriniz."),
  password: z
    .string()
    .min(
      AUTH_CONFIG.PASSWORD_RULES.MIN_LENGTH,
      `Şifre en az ${AUTH_CONFIG.PASSWORD_RULES.MIN_LENGTH} karakter olmalıdır.`
    )
    .regex(
      AUTH_CONFIG.PASSWORD_RULES.REGEX,
      "Şifre büyük/küçük harf, rakam ve özel karakter içermelidir."
    ),
  display_name: z
    .string()
    .trim()
    .min(1, "İsim gereklidir.")
    .max(100, "İsim en fazla 100 karakter olabilir."),
  role: z.enum(["STUDENT", "TEACHER"], {
    required_error: "Rol (STUDENT veya TEACHER) zorunludur.",
  }),
  invitation_token: z
    .string()
    .min(1, "Davetiye token'ı zorunludur."),
  class_id: z.string().uuid().optional().nullable(),
});

interface InvitationRow {
  id: string;
  token_hash: string;
  role: string;
  class_id: string | null;
  group_id: string | null;
  created_by: string;
  expires_at: string;
  used_at: string | null;
  created_at: string;
}

export async function POST(req: NextRequest) {
  const admin = createAdminClient() as any;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Geçersiz istek gövdesi." },
      { status: 400 }
    );
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Doğrulama hatası",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 422 }
    );
  }

  const {
    email,
    password,
    display_name,
    role,
    invitation_token,
    class_id,
  } = parsed.data;

  // 1. Davetiye token'ını doğrula (hash üzerinden)
  const tokenHash = hashToken(invitation_token);
  const { data: invitationData, error: invError } = await admin
    .from("invitations")
    .select("*")
    .eq("token_hash", tokenHash)
    .single();
  const invitation = invitationData as InvitationRow | null;

  if (invError || !invitation) {
    return NextResponse.json(
      { error: "Geçersiz davetiye token'ı." },
      { status: 403 }
    );
  }

  if (invitation.used_at) {
    return NextResponse.json(
      { error: "Bu davetiye zaten kullanılmıştır." },
      { status: 403 }
    );
  }

  if (new Date(invitation.expires_at) < new Date()) {
    return NextResponse.json(
      { error: "Davetiye süresi dolmuştur." },
      { status: 403 }
    );
  }

  if (invitation.role !== role) {
    return NextResponse.json(
      { error: "Davetiye rolü ile istek rolü uyuşmuyor." },
      { status: 403 }
    );
  }

  // 2. Supabase Auth kullanıcısı oluştur (signup kapalı → admin client)
  const { data: authData, error: authError } =
    await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: false,
      user_metadata: { display_name, role },
    });

  if (authError || !authData?.user) {
    return NextResponse.json(
      {
        error: "Kullanıcı oluşturulamadı.",
        details: authError?.message,
      },
      { status: 400 }
    );
  }

  const userId = authData.user.id;

  // 3. public.users profili
  const { error: profileError } = await admin.from("users").insert({
    id: userId,
    email,
    display_name,
    locale: "tr",
    status: "active",
  });

  if (profileError) {
    // Yedekleme: profil oluşturulamazsa auth kullanıcısını geri al
    await admin.auth.admin.deleteUser(userId);
    return NextResponse.json(
      { error: "Profil oluşturulamadı.", details: profileError.message },
      { status: 400 }
    );
  }

  // 4. user_roles ataması
  const { error: roleError } = await admin.from("user_roles").insert({
    user_id: userId,
    role,
  });

  if (roleError) {
    await admin.auth.admin.deleteUser(userId);
    await admin.from("users").delete().eq("id", userId);
    return NextResponse.json(
      { error: "Rol atanamadı.", details: roleError.message },
      { status: 400 }
    );
  }

  // 5. Öğrenci / öğretmen profil uzantısı
  if (role === "STUDENT") {
    await admin.from("student_profiles").insert({
      user_id: userId,
      target_level: "B1",
      current_level: "A2",
    });
  } else {
    await admin.from("teacher_profiles").insert({ user_id: userId });
  }

  // 6. Sınıfa veya gruba otomatik kayıt (Davetiye kabul akışı)
  if (invitation.class_id && role === "STUDENT") {
    await admin.from("class_students").upsert(
      {
        class_id: invitation.class_id,
        student_id: userId,
        joined_at: new Date().toISOString(),
      },
      { onConflict: "class_id,student_id" }
    );
  }

  if (invitation.group_id) {
    await admin.from("group_members").upsert(
      {
        group_id: invitation.group_id,
        user_id: userId,
        joined_at: new Date().toISOString(),
      },
      { onConflict: "group_id,user_id" }
    );
  }

  // 7. Davetiyeyi kullanılmış işaretle
  await admin
    .from("invitations")
    .update({ used_at: new Date().toISOString() })
    .eq("id", invitation.id);

  return NextResponse.json(
    {
      id: userId,
      email,
      display_name,
      role,
      class_id: invitation.class_id,
      message:
        "Kayıt oluşturuldu. E-posta onay bağlantınızı kontrol ediniz.",
    },
    { status: 201 }
  );
}
