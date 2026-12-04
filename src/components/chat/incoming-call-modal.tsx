"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Phone, PhoneOff, Sparkles } from "lucide-react";
import { usePlatform } from "@/lib/platform/platform-context";
import { useToast } from "@/components/ui";

export function IncomingCallModal() {
  const router = useRouter();
  const { addToast } = useToast();
  const { data, refresh, setSpeakingSheetOpen, preJoinMicMuted } = usePlatform();

  const call = data?.incomingCall || null;
  const [dismissedId, setDismissedId] = React.useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = React.useState(45);
  const [responding, setResponding] = React.useState(false);

  const visibleCall = call && call.id !== dismissedId ? call : null;

  // Countdown + gentle Web Audio ringtone + vibration
  React.useEffect(() => {
    if (!visibleCall) return;

    const expiryMs = Math.max(
      1,
      Math.round((new Date(visibleCall.expiresAt).getTime() - Date.now()) / 1000)
    );
    setSecondsLeft(Math.min(60, expiryMs));

    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      try {
        navigator.vibrate([300, 150, 300, 500]);
      } catch {
        // Ignore browser vibration restrictions
      }
    }

    let audioCtx: AudioContext | null = null;
    const playChime = () => {
      try {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return;
        audioCtx = audioCtx || new Ctx();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
        osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.18);
        gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.45);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.45);
      } catch {
        // Autoplay policy may block before user gesture
      }
    };

    playChime();
    const ringTimer = window.setInterval(playChime, 2600);
    const tickTimer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          void fetch("/api/platform/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "respond_call",
              callId: visibleCall.id,
              status: "missed",
            }),
          }).catch(() => null);
          setDismissedId(visibleCall.id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(ringTimer);
      window.clearInterval(tickTimer);
      if (audioCtx) {
        audioCtx.close().catch(() => null);
      }
    };
  }, [visibleCall]);

  if (!visibleCall) return null;

  const handleDecline = async () => {
    setResponding(true);
    try {
      await fetch("/api/platform/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "respond_call",
          callId: visibleCall.id,
          status: "declined",
        }),
      });
      setDismissedId(visibleCall.id);
      void refresh();
    } finally {
      setResponding(false);
    }
  };

  const handleAnswer = () => {
    if (visibleCall.delivery === "GOOGLE_MEET" && visibleCall.targetLink) {
      window.open(visibleCall.targetLink, "_blank", "noopener,noreferrer");
    }
    setResponding(true);
    void (async () => {
      try {
        await fetch("/api/platform/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "respond_call",
            callId: visibleCall.id,
            status: "answered",
          }),
        });
        setDismissedId(visibleCall.id);
        addToast(`${visibleCall.eventTitle} etkinliğine bağlanılıyor...`, "success");

        if (visibleCall.delivery === "GOOGLE_MEET") {
          void refresh();
          return;
        }

        if (visibleCall.delivery === "SPEAKING_ROOM") {
          const roomId = visibleCall.targetLink.startsWith("room:")
            ? visibleCall.targetLink.replace("room:", "")
            : data?.speakingRooms[0]?.id;
          if (roomId) {
            await fetch("/api/platform/speaking", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "join",
                roomId,
                isMuted: preJoinMicMuted,
              }),
            }).catch(() => null);
          }
          await refresh();
          setSpeakingSheetOpen(true);
          return;
        }

        await refresh();
        router.push("/games");
      } finally {
        setResponding(false);
      }
    })();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Gelen ders çağrısı"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-between bg-gradient-to-b from-[#03141E] via-[#086288] to-[#03141E] px-6 py-14 text-white"
    >
      <div className="flex flex-col items-center text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFEFC4] px-4 py-1.5 text-xs font-bold text-[#086288] ring-1 ring-[#97D7FF]/40">
          <Sparkles className="h-3.5 w-3.5" />
          Canlı Ders Çağrısı • {secondsLeft}s
        </span>
        <h2 className="mt-6 text-2xl font-bold tracking-tight sm:text-3xl">
          {visibleCall.callerName}
        </h2>
        <p className="mt-2 max-w-md text-base text-[#97D7FF]">
          sizi <span className="font-semibold text-[#FFEFC4]">{visibleCall.eventTitle}</span> etkinliğine
          çağırıyor
        </p>
      </div>

      <div className="relative flex items-center justify-center">
        <span className="absolute h-40 w-40 animate-ping rounded-full bg-[#97D7FF]/25" />
        <span className="absolute h-28 w-28 animate-pulse rounded-full bg-[#4D8DBA]/35" />
        <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-[#4D8DBA] shadow-2xl shadow-[#97D7FF]/30 ring-2 ring-[#FFEFC4]/60">
          <Phone className="h-10 w-10 text-[#FFEFC4]" />
        </div>
      </div>

      <div className="flex w-full max-w-sm items-center justify-around gap-6">
        <button
          type="button"
          disabled={responding}
          onClick={handleDecline}
          className="flex flex-col items-center gap-2 focus:outline-none"
        >
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-600 shadow-lg shadow-rose-600/30 transition hover:bg-rose-500 active:scale-95">
            <PhoneOff className="h-7 w-7 text-white" />
          </span>
          <span className="text-xs font-medium text-slate-300">Reddet</span>
        </button>

        <button
          type="button"
          disabled={responding}
          onClick={handleAnswer}
          className="flex flex-col items-center gap-2 focus:outline-none"
        >
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 shadow-lg shadow-emerald-500/40 transition hover:bg-emerald-400 active:scale-95">
            <Phone className="h-7 w-7 text-white" />
          </span>
          <span className="text-xs font-semibold text-emerald-300">Katıl</span>
        </button>
      </div>
    </div>
  );
}
