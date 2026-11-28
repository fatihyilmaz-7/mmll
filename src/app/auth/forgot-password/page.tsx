"use client";

import { useState } from "react";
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

const forgotSchema = z.object({
  email: z.string().email("Geçerli bir e-posta adresi giriniz."),
});

type ForgotForm = z.infer<typeof forgotSchema>;

export default function ForgotPasswordPage() {
  const [form, setForm] = useState<ForgotForm>({ email: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleChange = (name: keyof ForgotForm, value: string) => {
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

  const validateField = (name: keyof ForgotForm, value: string) => {
    try {
      forgotSchema.shape[name].parse(value);
      return null;
    } catch (err) {
      if (err instanceof z.ZodError) {
        return err.errors?.[0]?.message || "Geçersiz değer";
      }
      return "Geçersiz değer";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setServerError(null);

    const parsed = forgotSchema.safeParse(form);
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
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.email }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setServerError(data.error || "Şifre sıfırlama bağlantısı gönderilemedi.");
        return;
      }

      setSent(true);
    } catch (err) {
      setServerError("Sunucuya bağlanılamadı. Lütfen tekrar deneyiniz.");
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <Card className="w-full max-w-md mx-auto mt-10 p-6">
        <CardHeader>
          <CardTitle>Sıfırlama bağlantısı gönderildi ✓</CardTitle>
          <CardDescription>
            E-posta adresinize şifre sıfırlama bağlantısı gönderildi.
            Posta kutunuzu kontrol ediniz.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Bağlantıya tıkladıktan sonra yeni şifrenizi belirleyebilirsiniz.
          </p>
        </CardContent>
        <CardFooter>
          <Button variant="primary" size="lg" className="w-full" onClick={() => { window.location.href = "/login"; }}>
            Giriş sayfasına git
          </Button>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md mx-auto mt-10 p-6">
      <CardHeader>
        <CardTitle>Şifrenizi mi unuttunuz?</CardTitle>
        <CardDescription>
          E-posta adresinizi giriniz, şifre sıfırlama bağlantısını gönderelim.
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
            Sıfırlama bağlantısı gönder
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
