"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { AlertCircle } from "lucide-react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center space-y-4">
      <div className="h-14 w-14 rounded-2xl bg-red-100 dark:bg-red-950 flex items-center justify-center text-red-600">
        <AlertCircle className="h-8 w-8" />
      </div>
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          Sayfa Yüklenirken Hata Oluştu
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mt-1">
          {error.message || "Uygulamada geçici bir sorun meydana geldi."}
        </p>
      </div>
      <Button onClick={() => reset()} size="md">
        Yeniden Dene
      </Button>
    </div>
  );
}
