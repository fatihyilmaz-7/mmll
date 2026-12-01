"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Clock, ExternalLink, PhoneCall, PhoneMissed, X } from "lucide-react";
import { Button } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { usePlatformStore } from "@/stores/platform-store";

const RING_TIMEOUT_SECONDS = 45;

/**
 * Full-screen lesson-call ring UI (T-0099 & T-0100).
 * Includes vibration pattern, 45s auto-timeout, busy/decline actions, and live routing.
 */
export function IncomingCallModal() {
  const { t } = useI18n();
  const router = useRouter();
  const call = usePlatformStore((state) => state.activeIncomingCall);
  const currentUser = usePlatformStore((state) => state.currentUser);
  const events = usePlatformStore((state) => state.events);
  const joinActiveCall = usePlatformStore((state) => state.joinActiveCall);
  const dismiss = usePlatformStore((state) => state.dismissIncomingCall);
  const joinRoom = usePlatformStore((state) => state.joinSpeakingRoom);
  const setSpeakingSheetOpen = usePlatformStore((state) => state.setSpeakingSheetOpen);

  const [remaining, setRemaining] = React.useState(RING_TIMEOUT_SECONDS);

  React.useEffect(() => {
    if (!call || currentUser.role !== "STUDENT") return;
    setRemaining(RING_TIMEOUT_SECONDS);

    // Trigger mobile vibration pattern when supported
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      try {
        navigator.vibrate([300, 150, 300, 150, 300]);
      } catch {
        // ignore
      }
    }

    const timer = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          dismiss();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(timer);
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        try {
          navigator.vibrate(0);
        } catch {
          // ignore
        }
      }
    };
  }, [call, currentUser.role, dismiss]);

  if (!call || currentUser.role !== "STUDENT") return null;

  const event = events.find((candidate) => candidate.id === call.eventId);

  const handleJoin = () => {
    if (event?.delivery === "GOOGLE_MEET" && event.meetLink) {
      window.open(event.meetLink, "_blank", "noopener,noreferrer");
    } else if (event?.delivery === "SPEAKING_ROOM" && event.speakingRoomId) {
      joinRoom(event.speakingRoomId);
      setSpeakingSheetOpen(true);
    } else if (event?.delivery === "IN_APP_GAME") {
      router.push("/games");
    } else {
      router.push(`/calls/${call.eventId}`);
    }
    joinActiveCall();
  };

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label={t("call.incoming")}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md"
    >
      <motion.div
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-emerald-400/70 bg-white p-6 text-center shadow-2xl dark:bg-slate-900"
      >
        <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-500/20 dark:bg-emerald-950 dark:text-emerald-400">
          <PhoneCall className="h-9 w-9 animate-bounce" />
        </div>

        <span className="mb-2 inline-block rounded-full bg-emerald-100 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          {t("call.incoming")}
        </span>
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">{call.eventTitle}</h3>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {t("call.from", { name: call.callerName })}
        </p>

        <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <Clock className="h-3 w-3" />
          {remaining}s
        </p>

        <div className="mt-6 flex gap-2">
          <Button variant="outline" className="flex-1 gap-1" onClick={dismiss}>
            <X className="h-4 w-4" />
            {t("call.decline")}
          </Button>
          <Button variant="accent" className="flex-1 gap-1" onClick={handleJoin}>
            {t("call.join")}
            <ExternalLink className="h-4 w-4" />
          </Button>
        </div>

        <button
          type="button"
          onClick={dismiss}
          className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
        >
          <PhoneMissed className="h-3 w-3" />
          Şu an meşgulüm (öğretmene bildir)
        </button>
      </motion.div>
    </div>
  );
}
