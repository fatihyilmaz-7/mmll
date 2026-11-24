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

const loginSchema = z.object({
  email: z.string().email("Geçerli bir e-posta adresi giriniz."),
  password: z.string().min(1, "Şifre zorunludur."),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const [form, setForm] = useState<LoginForm>({ email: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleChange = (name: keyof LoginForm, value: string) => {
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

  const validateField = (name: keyof LoginForm, value: string) => {
    try {
      loginSchema.shape[name].parse(value);
      return null;
    } catch (err: any) {
      return err.errors?.[0]?.message || "Geçersiz değer";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setServerError(null);

    const parsed = loginSchema.safeParse(form);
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
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.email, password: form.password }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setServerError(data.error || `Giriş başarısız (HTTP ${res.status})`);
        return;
      }

      window.location.href = "/dashboard";
    } catch (err) {
      setServerError("Sunucuya bağlanılamadı. Lütfen tekrar deneyiniz.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-md mx-auto mt-10 p-6">
      <CardHeader>
        <CardTitle>Giriş Yapın</CardTitle>
        <CardDescription>
          LangRoom hesabınıza giriş yaparak derslerinize devam edin.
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
            Giriş Yap
          </Button>
        </form>
      </CardContent>
      <CardFooter className="flex flex-col gap-2">
        <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
          Henüz bir hesabınız yok mu?
          <a href="/register" className="text-primary-600 dark:text-primary-400 font-medium underline underline-offset-2 hover:text-primary-700">
            Kayıt olun
          </a>
        </p>
      </CardFooter>
    </Card>
  );
}
