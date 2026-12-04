import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  getServerAuthClient,
  getSessionPlatformUser,
  hasServiceRoleKey,
  isSupabaseConfigured,
  logPlatformActivity,
} from "@/lib/supabase/platform-db";
import { getSupabaseSecretKey, getSupabaseUrl } from "@/lib/supabase/env";

const registerSchema = z.object({
  name: z.string().min(2, "Ad Soyad en az 2 karakter olmalıdır.").max(100),
  email: z.string().email("Geçerli bir e-posta adresi giriniz."),
  password: z
    .string()
    .min(8, "Şifre en az 8 karakter olmalıdır.")
    .regex(/[A-Z]/, "Şifre en az bir büyük harf içermelidir.")
    .regex(/[a-z]/, "Şifre en az bir küçük harf içermelidir.")
    .regex(/[0-9]/, "Şifre en az bir rakam içermelidir."),
  targetLevel: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).optional().default("B1"),
  threeMonthGoal: z.string().max(400).optional().default(""),
});

export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Supabase bağlantısı yapılandırılmamış. Lütfen önce Supabase URL ve API anahtarlarınızı kaydedin.",
        code: "SUPABASE_NOT_CONFIGURED",
      },
      { status: 503 }
    );
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON verisi." }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Doğrulama hatası." },
      { status: 422 }
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  const displayName = parsed.data.name.trim();
  const metadata = {
    display_name: displayName,
    name: displayName,
    target_level: parsed.data.targetLevel,
    three_month_goal: parsed.data.threeMonthGoal.trim(),
  };

  // If Service Role Key is available, create confirmed user via Admin Auth API and sign them in immediately
  if (hasServiceRoleKey()) {
    const adminAuth = createClient(
      getSupabaseUrl(),
      getSupabaseSecretKey(),
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    const { count: existingAdmins } = await adminAuth
      .from("user_roles")
      .select("*", { count: "exact", head: true })
      .eq("role", "SUPER_ADMIN");

    const { data: createdData, error: createErr } = await adminAuth.auth.admin.createUser({
      email,
      password: parsed.data.password,
      email_confirm: true,
      user_metadata: metadata,
    });

    if (createErr) {
      return NextResponse.json(
        {
          error: createErr.message.toLowerCase().includes("already")
            ? "Bu e-posta adresi zaten kayıtlı."
            : createErr.message,
        },
        { status: 409 }
      );
    }

    // Explicitly guarantee every newly registered user starts strictly as STUDENT when a SuperAdmin already exists
    if ((existingAdmins ?? 0) > 0 && createdData.user?.id) {
      await adminAuth.from("user_roles").delete().eq("user_id", createdData.user.id);
      await adminAuth
        .from("user_roles")
        .upsert({ user_id: createdData.user.id, role: "STUDENT" }, { onConflict: "user_id,role" });
    }

    const ssrClient = getServerAuthClient();
    await ssrClient.auth.signInWithPassword({
      email,
      password: parsed.data.password,
    });

    const user = await getSessionPlatformUser();
    if (user) {
      await logPlatformActivity({
        user,
        eventType: "AUTH_REGISTER",
        details: `Yeni hesap oluşturuldu (${user.roles.join(", ")})`,
      });
    }

    return NextResponse.json({ ok: true, user, requiresEmailConfirmation: false }, { status: 201 });
  }

  // Standard Anon Key Supabase Auth SignUp
  const ssrClient = getServerAuthClient();
  const { data: signUpData, error: signUpErr } = await ssrClient.auth.signUp({
    email,
    password: parsed.data.password,
    options: { data: metadata },
  });

  if (signUpErr) {
    return NextResponse.json(
      {
        error: signUpErr.message.toLowerCase().includes("already")
          ? "Bu e-posta adresi zaten kayıtlı."
          : signUpErr.message,
      },
      { status: 400 }
    );
  }

  const requiresEmailConfirmation = !signUpData.session;
  const user = requiresEmailConfirmation ? null : await getSessionPlatformUser();

  if (user) {
    await logPlatformActivity({
      user,
      eventType: "AUTH_REGISTER",
      details: `Yeni hesap oluşturuldu (${user.roles.join(", ")})`,
    });
  }

  return NextResponse.json(
    { ok: true, user, requiresEmailConfirmation },
    { status: 201 }
  );
}
