"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { z } from "zod";
import { AUTH_CONFIG } from "@/lib/auth/config";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const registerSchema = z.object({
  email: z.string().email("Geçerli bir e-posta adresi giriniz."),
  password: z
    .string()
    .min(AUTH_CONFIG.PASSWORD_RULES.MIN_LENGTH, {
      message: `Şifre en az ${AUTH_CONFIG.PASSWORD_RULES.MIN_LENGTH} karakter olmalıdır.`,
    })
    .regex(AUTH_CONFIG.PASSWORD_RULES.REGEX, {
      message:
        "Şifre büyük/küçük harf, rakam ve özel karakter içermelidir.",
    }),
  display_name: z
    .string()
    .min(1, "İsim gereklidir.")
    .max(100, "İsim en fazla 100 karakter olabilir."),
  role: z.enum(["STUDENT", "TEACHER"], {
    required_error: "Lütfen bir rol seçiniz.",
  }),
});

type RegisterForm = z.infer<typeof registerSchema>;

interface RoleOption {
  value: RegisterForm["role"];
  label: string;
}

const ROLE_OPTIONS: RoleOption[] = [
  { value: "STUDENT", label: "Öğrenci — İngilizce öğrenmek istiyorum" },
  { value: "TEACHER", label: "Öğretmen — İngilizce ders vermek istiyorum" },
];

export default function RegisterPage() {
  const searchParams = useSearchParams();
  const invitationToken = searchParams.get("token") || "";

  const [form, setForm] = useState<RegisterForm>({
    email: "",
    password: "",
    display_name: "",
    role: "STUDENT",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const validateField = (name: keyof RegisterForm, value: string) => {
    try {
      registerSchema.shape[name].parse(value);
      return null;
    } catch (err: any) {
      return err.errors?.[0]?.message || "Geçersiz değer";
    }
  };

  const handleChange = (
    name: keyof RegisterForm,
    value: string | React.SelectHTMLAttributes<HTMLSelectElement>["value"]
  ) => {
    const nextValue = value as string;
    setForm((prev) => ({ ...prev, [name]: nextValue }));
    const error = validateField(name, nextValue);
    if (error) {
      setErrors((prev) => ({ ...prev, [name]: error }));
    } else {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setServerError(null);

    const parsed = registerSchema.safeParse(form);
    if (!parsed.success) {
      const fieldErrors = parsed.error.flatten().fieldErrors;
      setErrors(
        Object.fromEntries(
          Object.entries(fieldErrors).map(([key, val]) => [key, val?.[0] || ""])
        )
      );
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.email,
          password: form.password,
          display_name: form.display_name,
          role: form.role,
          invitation_token: invitationToken,
          class_id: null,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setServerError(
          data.error ||
            data.details ||
            `Kayıt başarısız (HTTP ${res.status})`
        );
        return;
      }

      setSuccess(true);
    } catch (err) {
      setServerError("Sunucuya bağlanılamadı. Lütfen tekrar deneyiniz.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <Card className="w-full max-w-md mx-auto mt-10 p-6">
        <CardHeader>
          <CardTitle>Kayıt oluşturuldu ✓</CardTitle>
          <CardDescription>
            Davetiye ile kaydınız tamamlandı. E-posta onay bağlantınızı
            kontrol ediniz.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Giriş sayfasına yönlendiriliyorsunuz…
          </p>
        </CardContent>
        <CardFooter>
          <Button
            variant="primary"
            onClick={() => {
              window.location.href = "/login";
            }}
          >
            Giriş sayfasına git
          </Button>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md mx-auto mt-10 p-6">
      <CardHeader>
        <CardTitle>Hesap Oluşturun</CardTitle>
        <CardDescription>
          LangRoom’da dil yolculuğunuza başlayın. Davetiye token’ınız ile
          kayıt olabilirsiniz.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="E-posta"
            type="email"
            value={form.email}
            onChange={(e) => handleChange("email", e.target.value)}
            error={errors.email}
            placeholder="name@example.com"
            required
          />

          <Input
            label="Şifre"
            type="password"
            value={form.password}
            onChange={(e) => handleChange("password", e.target.value)}
            error={errors.password}
            placeholder="••••••••••"
            required
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            En az {AUTH_CONFIG.PASSWORD_RULES.MIN_LENGTH} karakter, büyük/
            küçük harf, rakam ve özel karakter içermeli.
          </p>

          <Input
            label="İsim ve Soyisim"
            type="text"
            value={form.display_name}
            onChange={(e) => handleChange("display_name", e.target.value)}
            error={errors.display_name}
            placeholder="Ahmet Yılmaz"
            required
          />

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Rol Seçiniz
            </label>
            <div className="grid grid-cols-2 gap-2">
              {ROLE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-pressed={form.role === opt.value}
                  onClick={() => handleChange("role", opt.value)}
                  className={`flex flex-col items-center justify-center gap-1 p-2 rounded-xl border transition-colors text-sm ${
                    form.role === opt.value
                      ? "border-primary-500 bg-primary-50 text-primary-700"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {errors.role && (
              <p className="text-xs text-danger-500">{errors.role}</p>
            )}
          </div>

          {invitationToken && (
            <input type="hidden" name="invitation_token" value={invitationToken} />
          )}

          {serverError && (
            <p className="text-xs text-danger-500 text-center">{serverError}</p>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={loading}
            disabled={loading}
            className="w-full"
          >
            Hesap Oluştur
          </Button>
        </form>
      </CardContent>
      <CardFooter className="flex flex-col gap-2">
        <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
          Zaten bir hesabınız var mı?
          <a href="/login" className="text-primary-600 dark:text-primary-400 font-medium underline underline-offset-2 hover:text-primary-700">
            Giriş yapın
          </a>
        </p>
      </CardFooter>
    </Card>
  );
}
