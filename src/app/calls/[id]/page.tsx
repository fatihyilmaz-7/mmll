"use client";

import * as React from "react";
import Link from "next/link";
import { PhoneCall } from "lucide-react";
import { Button, Card, CardContent } from "@/components/ui";
import { usePlatform } from "@/lib/platform/platform-context";

export default function CallDetailPage() {
  const { data } = usePlatform();
  const activeCall = data?.incomingCall;

  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-4 py-14 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
          <PhoneCall className="h-7 w-7" />
        </div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          {activeCall ? `Aktif Ders Çağrısı: ${activeCall.eventTitle}` : "Ders Çağrısı"}
        </h1>
        <p className="max-w-md text-sm text-slate-500">
          {activeCall
            ? `${activeCall.callerName} tarafından başlatılan çağrı şu anda aktif.`
            : "Bu ders çağrısı sona ermiş veya yanıtlanmış. Yeni çağrılar ve sohbetler için İletişim ekranına geçebilirsiniz."}
        </p>
        <div className="flex gap-2">
          <Link href="/contact">
            <Button variant="primary">İletişime Git</Button>
          </Link>
          <Link href="/events">
            <Button variant="outline">Etkinlikler</Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
