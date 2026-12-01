"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Hand,
  Mic,
  MicOff,
  PhoneOff,
  Users,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Avatar, Badge, Button, Card } from "@/components/ui";
import { usePlatformStore } from "@/stores/platform-store";

/**
 * Active Lesson Call Screen UI (T-0101).
 * Audio/Video toggles, Raise Hand, Speaker control, live duration timer, and End Call.
 */
export default function ActiveCallPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const currentUser = usePlatformStore((s) => s.currentUser);

  const [muted, setMuted] = React.useState(false);
  const [videoOn, setVideoOn] = React.useState(true);
  const [speakerOn, setSpeakerOn] = React.useState(true);
  const [handRaised, setHandRaised] = React.useState(false);
  const [elapsed, setElapsed] = React.useState(0);

  React.useEffect(() => {
    const timer = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const mm = String(Math.floor(elapsed / 60)).padStart(2, "0");
  const ss = String(elapsed % 60).padStart(2, "0");

  const handleEndCall = async () => {
    await fetch(`/api/calls/${params.id}/end`, { method: "POST" }).catch(() => null);
    router.push("/calls");
  };

  return (
    <div className="flex min-h-[75vh] flex-col justify-between rounded-3xl bg-slate-950 p-5 text-white shadow-2xl">
      {/* Top status bar */}
      <div className="flex items-center justify-between">
        <div>
          <Badge variant="live">CANLI DERS ÇAĞRISI</Badge>
          <p className="mt-1 text-sm font-bold">Oda #{String(params.id).slice(0, 8)}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-slate-800 px-3 py-1 font-mono text-xs font-semibold text-emerald-400">
            {mm}:{ss}
          </span>
        </div>
      </div>

      {/* Participant Video/Audio Stage */}
      <div className="my-6 grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 items-center">
        <Card className="relative flex h-44 flex-col items-center justify-center border-slate-800 bg-slate-900/90 text-white">
          <Avatar fallback={currentUser.name} size="lg" isOnline />
          <p className="mt-2 text-xs font-bold">{currentUser.name} (Sen)</p>
          <p className="text-[10px] text-slate-400">
            {videoOn ? "Kamera Açık" : "Sesli Mod"} · {muted ? "Sessizde" : "Konuşuyor"}
          </p>
          {handRaised ? (
            <span className="absolute right-3 top-3 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
              ✋ Söz İstiyor
            </span>
          ) : null}
        </Card>

        <Card className="flex h-44 flex-col items-center justify-center border-slate-800 bg-slate-900/60 text-slate-300">
          <Users className="h-8 w-8 text-emerald-400 mb-2" />
          <p className="text-xs font-semibold text-white">LiveKit SFU Oturumu Aktif</p>
          <p className="mt-0.5 text-[10px] text-slate-400">Katılımcılar düşük gecikme ile bağlandı</p>
        </Card>
      </div>

      {/* Bottom Controls */}
      <div className="flex items-center justify-center gap-3 pt-2">
        <Button
          size="icon"
          variant={muted ? "danger" : "outline"}
          className="h-12 w-12 rounded-full border-slate-700 bg-slate-800 text-white"
          onClick={() => setMuted((v) => !v)}
          aria-label={muted ? "Mikrofonu Aç" : "Mikrofonu Kapat"}
        >
          {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </Button>

        <Button
          size="icon"
          variant={!videoOn ? "danger" : "outline"}
          className="h-12 w-12 rounded-full border-slate-700 bg-slate-800 text-white"
          onClick={() => setVideoOn((v) => !v)}
          aria-label={videoOn ? "Kamerayı Kapat" : "Kamerayı Aç"}
        >
          {videoOn ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
        </Button>

        <Button
          size="icon"
          variant="outline"
          className="h-12 w-12 rounded-full border-slate-700 bg-slate-800 text-white"
          onClick={() => setSpeakerOn((v) => !v)}
          aria-label={speakerOn ? "Hoparlörü Kapat" : "Hoparlörü Aç"}
        >
          {speakerOn ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
        </Button>

        <Button
          size="icon"
          variant={handRaised ? "primary" : "outline"}
          className="h-12 w-12 rounded-full border-slate-700 bg-slate-800 text-white"
          onClick={() => setHandRaised((v) => !v)}
          aria-label="Söz İste"
        >
          <Hand className="h-5 w-5" />
        </Button>

        <Button
          size="icon"
          variant="danger"
          className="h-12 w-12 rounded-full"
          onClick={() => void handleEndCall()}
          aria-label="Çağrıyı Sonlandır"
        >
          <PhoneOff className="h-5 w-5" />
        </Button>
      </div>
    </div>
  );
}
