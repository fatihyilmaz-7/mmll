"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { z } from "zod";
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

const resetSchema = z.object({
  password: z
    .string()
    .min(10, "Şifre en az 10 karakter olmalıdır.")
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{10,}$/,
      "Şifre büyük/küçük harf, rakam ve özel karakter içermelidir."
    ),
  confirm_password: z.string().min(1, "Şifre onayı zorunludur."),
}).refine((data) => data.password === data.confirm_password, {
  message: "Şifreler eşleşmiyor.",
  path: ["confirm_password"],
});

type ResetForm = z.infer<typeof resetSchema>;

export default function ResetPasswordPage() {
  const searchParams = useSearchParams();
  const tokenHash = searchParams.get("token_hash") || "";

  const [form, setForm] = useState<ResetForm>({ password: "", confirm_password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [reset, setReset] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleChange = (name: keyof ResetForm, value: string) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    const error = validateField(name, value);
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

  const passwordRegex =
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{10,}$/;

  const validateField = (name: keyof ResetForm, value: string) => {
    if (name === "password") {
      if (!passwordRegex.test(value)) {
        return "Şifre en az 10 karakter, büyük/küçük harf, rakam ve özel karakter içermelidir.";
      }
      return null;
    }
    if (name === "confirm_password") {
      if (!value) {
        return "Şifre onayı zorunludur.";
      }
      if (value !== form.password) {
        return "Şifreler eşleşmiyor.";
      }
      return null;
    }
    return null;
  };

  useEffect(() => {
    if (!tokenHash) {
      setServerError("Şifre sıfırlama token'ı eksik. Lütfen sıfırlama bağlantısını kullanın.");
    }
  }, [tokenHash]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setServerError(null);

    const parsed = resetSchema.safeParse(form);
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
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token_hash: tokenHash, password: form.password }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setServerError(data.error || "Şifre sıfırlama başarısız oldu.");
        return;
      }

      setReset(true);
    } catch (err) {
      setServerError("Sunucuya bağlanılamadı. Lütfen tekrar deneyiniz.");
    } finally {
      setLoading(false);
    }
  };

  if (reset) {
    return (
      <Card className="w-full max-w-md mx-auto mt-10 p-6">
        <CardHeader>
          <CardTitle>Şifre sıfırlandı ✓</CardTitle>
          <CardDescription>
            Yeni şifreniz kaydedildi. Artık giriş yapabilirsiniz.
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Button variant="primary" size="lg" className="w-full" onClick={() => { window.location.href = "/login"; }}>
            Giriş yapın
          </Button>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md mx-auto mt-10 p-6">
      <CardHeader>
        <CardTitle>Yeni Şifre Belirleyin</CardTitle>
        <CardDescription>
          Yeni şifrenizi giriniz ve hesabınıza erişimi geri alın.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Yeni Şifre"
            type="password"
            value={form.password}
            onChange={(e) => handleChange("password", e.target.value)}
            error={errors.password}
            placeholder="••••••••••"
            required
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            En az 10 karakter, büyük/küçük harf, rakam ve özel karakter içermeli.
          </p>

          <Input
            label="Şifre Onayı"
            type="password"
            value={form.confirm_password}
            onChange={(e) => handleChange("confirm_password", e.target.value)}
            error={errors.confirm_password}
            placeholder="••••••••••"
            required
          />

          {serverError && (
            <p className="text-xs text-danger-500 text-center">{serverError}</p>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={loading}
            disabled={loading || !tokenHash}
            className="w-full"
          >
            Şifreyi sıfırla
          </Button>
        </form>
      </CardContent>
      <CardFooter className="flex flex-col gap-2">
        <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
          Şifrenizi hatırladınız mı?
          <a href="/login" className="text-primary-600 dark:text-primary-400 font-medium underline underline-offset-2 hover:text-primary-700">
            Giriş yapın
          </a>
        </p>
      </CardFooter>
    </Card>
  );
}
