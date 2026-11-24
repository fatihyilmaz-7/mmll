import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center space-y-4">
      <span className="text-5xl font-black text-primary-500">404</span>
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          Sayfa Bulunamadı
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mt-1">
          Aradığınız sayfa kaldırılmış, adı değiştirilmiş veya geçici olarak kullanım dışı olabilir.
        </p>
      </div>
      <Link href="/">
        <Button size="md">Ana Sayfaya Dön</Button>
      </Link>
    </div>
  );
}
