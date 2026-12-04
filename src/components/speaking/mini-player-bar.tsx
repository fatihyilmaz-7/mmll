"use client";

import * as React from "react";
import { ExternalLink, Maximize2, Mic, MicOff, PhoneOff, Radio } from "lucide-react";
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
      className="fixed bottom-[68px] left-3 right-3 z-40 md:bottom-4 md:left-auto md:right-6 md:w-96"
    >
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#97D7FF]/40 bg-[#052333]/95 px-3.5 py-2.5 text-white shadow-2xl backdrop-blur-md">
        <button
          type="button"
          onClick={() => setSpeakingSheetOpen(true)}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#086288] text-[#97D7FF]">
            <Radio className="h-4 w-4 animate-pulse" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-white">{activeRoom.title}</p>
            <p className="truncate text-[10px] text-[#FFEFC4]">
              {activeRoom.activeCount} kişi · Lobiye dön
            </p>
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-1.5">
          {activeRoom.meetingUrl ? (
            <button
              type="button"
              onClick={() => window.open(activeRoom.meetingUrl!, "_blank", "noopener,noreferrer")}
              aria-label="Canlı Derse Bağlan"
              title="Canlı Derse Bağlan"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFEFC4] text-[#086288] hover:bg-[#FDE4A3]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => void toggleMic()}
            aria-label={isMuted ? "Mikrofonu Aç" : "Mikrofonu Kapat"}
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-full transition",
              isMuted ? "bg-rose-600 text-white" : "bg-[#4D8DBA] text-[#FFEFC4]"
            )}
          >
            {isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setSpeakingSheetOpen(true)}
            aria-label="Genişlet"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#086288] text-[#97D7FF] hover:bg-[#4D8DBA] hover:text-white"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void leave()}
            aria-label="Odadan Ayrıl"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-600/20 text-rose-300 hover:bg-rose-600 hover:text-white"
          >
            <PhoneOff className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
