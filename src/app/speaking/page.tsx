"use client";

import * as React from "react";
import { Headphones, Loader2, Mic } from "lucide-react";
import { Button, Card, CardContent } from "@/components/ui";
import { usePlatform } from "@/lib/platform/platform-context";

export default function SpeakingLobbyPage() {
  const { data, loading, setSpeakingSheetOpen } = usePlatform();

  React.useEffect(() => {
    setSpeakingSheetOpen(true);
  }, [setSpeakingSheetOpen]);

  if (loading || !data) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-brand-500" />
      </div>
    );
  }

  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-4 py-14 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#97D7FF]/30 text-[#086288] dark:bg-[#086288]/50 dark:text-[#FFEFC4]">
          <Headphones className="h-8 w-8" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Speaking Club Sesli Odalar
        </h1>
        <p className="max-w-md text-sm text-slate-500">
          Aktif {data.speakingRooms.length} sesli oda bulunuyor. Odalara tek tıkla katılmak ve
          mikrofonunuzu yönetmek için Speaking Club panelini açın.
        </p>
        <Button variant="primary" onClick={() => setSpeakingSheetOpen(true)}>
          <Mic className="mr-1.5 h-4 w-4" />
          Speaking Club Panelini Aç
        </Button>
      </CardContent>
    </Card>
  );
}
