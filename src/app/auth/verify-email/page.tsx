"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function VerifyEmailPage() {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<"checking" | "success" | "error">("checking");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const verified = searchParams.get("verified");
    if (verified === "1") {
      setStatus("success");
      setMessage("E-posta adresiniz başarıyla doğrulandı. Giriş yapabilirsiniz.");
    } else {
      setStatus("error");
      setMessage("E-posta doğrulaması tamamlanamadı. Lütfen tekrar deneyiniz.");
    }
  }, [searchParams]);

  return (
    <Card className="w-full max-w-md mx-auto mt-10 p-6">
      <CardHeader>
        <CardTitle>
          {status === "success" ? "E-posta Doğrulandı ✓" : "Doğrulama Hatası"}
        </CardTitle>
        <CardDescription>{message}</CardDescription>
      </CardHeader>
      <CardContent>
        {status === "success" && (
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Artık giriş yaparak platformu kullanabilirsiniz.
          </p>
        )}
      </CardContent>
      <CardFooter>
        <Button variant="primary" size="lg" className="w-full" onClick={() => { window.location.href = "/login"; }}>
          Giriş yapın
        </Button>
      </CardFooter>
    </Card>
  );
}
