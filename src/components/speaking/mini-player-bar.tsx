"use client";

import * as React from "react";
import { Maximize2, Mic, MicOff, PhoneOff, Radio } from "lucide-react";
import { usePlatform } from "@/lib/platform/platform-context";
import { cn } from "@/lib/utils";

export function MiniPlayerBar() {
  const { data, speakingSheetOpen, setSpeakingSheetOpen, refresh } = usePlatform();

  if (!data || !data.activeSpeakingRoomId || speakingSheetOpen) return null;

  const activeRoom = data.speakingRooms.find((r) => r.id === data.activeSpeakingRoomId);
  if (!activeRoom) return null;

  const isMuted = data.myMicMuted;

  const toggleMic = async () => {
    await fetch("/api/platform/speaking", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_mute", roomId: activeRoom.id, isMuted: !isMuted }),
    });
    await refresh();
  };

  const leave = async () => {
    await fetch("/api/platform/speaking", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "leave", roomId: activeRoom.id }),
    });
    await refresh();
  };

  return (
    <div
      role="region"
      aria-label="Aktif Speaking Club Odası"
      className="fixed bottom-[68px] md:bottom-4 left-3 right-3 md:left-auto md:right-6 md:w-96 z-40"
    >
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-400/50 bg-slate-900/95 px-3.5 py-2.5 text-white shadow-2xl backdrop-blur-md">
        <button
          type="button"
          onClick={() => setSpeakingSheetOpen(true)}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400">
            <Radio className="h-4 w-4 animate-pulse" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-white">{activeRoom.title}</p>
            <p className="truncate text-[10px] text-emerald-300">
              {activeRoom.activeCount} kişi canlı · Lobiye dön
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => void toggleMic()}
            aria-label={isMuted ? "Mikrofonu Aç" : "Mikrofonu Kapat"}
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-full transition",
              isMuted ? "bg-rose-600 text-white" : "bg-emerald-500 text-white"
            )}
          >
            {isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setSpeakingSheetOpen(true)}
            aria-label="Genişlet"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void leave()}
            aria-label="Odadan Ayrıl"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-600/20 text-rose-400 hover:bg-rose-600 hover:text-white"
          >
            <PhoneOff className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
