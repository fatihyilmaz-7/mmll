"use client";

import * as React from "react";
import { Maximize2, Mic, MicOff, PhoneOff, Radio } from "lucide-react";
import { usePlatformStore } from "@/stores/platform-store";
import { cn } from "@/lib/utils";

/**
 * Persistent Mini Player Bar (T-0092).
 * Shown right above the bottom navigation bar whenever the user is inside an active
 * Speaking Club room and has minimized the SpeakingClubSheet so audio continues in the background.
 */
export function MiniPlayerBar() {
  const sheetOpen = usePlatformStore((s) => s.speakingSheetOpen);
  const setSheetOpen = usePlatformStore((s) => s.setSpeakingSheetOpen);
  const activeRoomId = usePlatformStore((s) => s.activeSpeakingRoomId);
  const rooms = usePlatformStore((s) => s.speakingRooms);
  const isMicMuted = usePlatformStore((s) => s.isMicMuted);
  const toggleMic = usePlatformStore((s) => s.toggleMicMute);
  const leaveRoom = usePlatformStore((s) => s.leaveSpeakingRoom);

  if (!activeRoomId || sheetOpen) return null;

  const activeRoom = rooms.find((r) => r.id === activeRoomId);
  if (!activeRoom) return null;

  return (
    <div
      role="region"
      aria-label="Aktif Speaking Club Odası"
      className="fixed bottom-[68px] left-0 right-0 z-40 mx-auto max-w-md md:max-w-2xl lg:max-w-4xl px-3"
    >
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-400/50 bg-slate-900/95 px-3 py-2 text-white shadow-xl backdrop-blur-md">
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400">
            <Radio className="h-4 w-4 animate-pulse" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-white">{activeRoom.title}</p>
            <p className="truncate text-[10px] text-emerald-300">
              {activeRoom.activeUsersCount} kişi canlı · Genişletmek için dokun
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleMic}
            aria-label={isMicMuted ? "Mikrofonu Aç" : "Mikrofonu Kapat"}
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-full transition",
              isMicMuted ? "bg-rose-600 text-white" : "bg-emerald-500 text-white"
            )}
          >
            {isMicMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            aria-label="Odayı Büyüt"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={leaveRoom}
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
