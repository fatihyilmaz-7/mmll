"use client";

import * as React from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Award,
  ChevronDown,
  ChevronUp,
  LogOut,
  MessageSquareQuote,
  Mic,
  MicOff,
  Plus,
  Radio,
  ShieldAlert,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { Badge, Button, Card, Input, useToast } from "@/components/ui";
import { usePlatform } from "@/lib/platform/platform-context";
import { cn } from "@/lib/utils";

const SPAM_REASONS = [
  "Konuşmayı kasıtlı olarak bölüyor / rahatsız edici ses",
  "Uygunsuz dil veya hakaret",
  "Oda kurallarına ve konuya uymuyor",
];

const DISCUSSION_PROMPTS_BY_LEVEL: Record<string, string[]> = {
  A1: [
    "What does your typical morning routine look like?",
    "What is your favorite food to cook or order?",
    "Describe your hometown in three sentences.",
  ],
  A2: [
    "Tell us about the most memorable trip you took last year.",
    "What skill did you learn recently, and why?",
    "Do you prefer watching movies at home or at the cinema?",
  ],
  B1: [
    "How has remote work or online education changed daily life?",
    "If you could live in another country for a year, where would you go?",
    "What habits help you stay productive under pressure?",
  ],
  B2: [
    "In what ways will AI reshape software, healthcare, and education?",
    "Should companies adopt a four-day workweek? Defend your view.",
    "Describe a tough decision you made and what it taught you.",
  ],
  C1: [
    "To what extent does language shape the way we perceive reality?",
    "How should cities balance rapid economic growth with sustainability?",
  ],
  C2: [
    "Debate: Is technological convenience eroding deep human focus?",
  ],
};

interface SpeechRecInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function SpeakingClubSheet() {
  const { addToast } = useToast();
  const {
    data,
    speakingSheetOpen,
    setSpeakingSheetOpen,
    preJoinMicMuted,
    setPreJoinMicMuted,
    refresh,
    isStaff,
    isSuperAdmin,
  } = usePlatform();

  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const [reporting, setReporting] = React.useState<{ roomId: string; userId: string } | null>(null);
  const [reason, setReason] = React.useState(SPAM_REASONS[0]);
  const [creatingRoom, setCreatingRoom] = React.useState(false);
  const [newTitle, setNewTitle] = React.useState("");
  const [newTopic, setNewTopic] = React.useState("");
  const [newLevel, setNewLevel] = React.useState("B1");
  const [busy, setBusy] = React.useState(false);

  // Live Speech-to-Text Speaking Fluency Coach
  const [coachActive, setCoachActive] = React.useState(false);
  const [liveTranscript, setLiveTranscript] = React.useState("");
  const recRef = React.useRef<SpeechRecInstance | null>(null);

  React.useEffect(() => {
    if (!speakingSheetOpen && recRef.current) {
      recRef.current.stop();
      recRef.current = null;
      setCoachActive(false);
    }
  }, [speakingSheetOpen]);

  if (!speakingSheetOpen || !data) return null;

  const { speakingRooms, activeSpeakingRoomId, myMicMuted } = data;
  const activeRoom = speakingRooms.find((r) => r.id === activeSpeakingRoomId) || null;
  const effectiveMuted = activeRoom ? myMicMuted : preJoinMicMuted;

  const toggleSpeechCoach = () => {
    if (coachActive) {
      recRef.current?.stop();
      recRef.current = null;
      setCoachActive(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecInstance;
      webkitSpeechRecognition?: new () => SpeechRecInstance;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      addToast("Tarayıcınız canlı ses tanıma (Web Speech API) özelliğini desteklemiyor (Chrome/Edge önerilir).", "info");
      return;
    }

    const rec = new Ctor();
    rec.lang = "en-US";
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (ev) => {
      let text = "";
      for (let i = 0; i < ev.results.length; i += 1) {
        text += `${ev.results[i][0].transcript} `;
      }
      setLiveTranscript(text.trim());
    };
    rec.onerror = () => setCoachActive(false);
    rec.start();
    recRef.current = rec;
    setCoachActive(true);
  };

  const handleJoin = async (roomId: string) => {
    setBusy(true);
    try {
      const res = await fetch("/api/platform/speaking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "join", roomId, isMuted: preJoinMicMuted }),
      });
      if (res.ok) {
        addToast("Sesli odaya katıldın!", "success");
        await refresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async (roomId: string) => {
    setBusy(true);
    try {
      await fetch("/api/platform/speaking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "leave", roomId }),
      });
      addToast("Sesli odadan ayrıldın.", "info");
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleCloseRoom = async (roomId: string) => {
    setBusy(true);
    try {
      const res = await fetch("/api/platform/speaking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_room", roomId }),
      });
      if (res.ok) {
        addToast("Speaking Club odası kapatıldı.", "info");
        await refresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleToggleMic = async () => {
    if (!activeRoom) {
      setPreJoinMicMuted(!preJoinMicMuted);
      return;
    }
    const nextMuted = !myMicMuted;
    await fetch("/api/platform/speaking", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_mute", roomId: activeRoom.id, isMuted: nextMuted }),
    });
    await refresh();
  };

  const handleReportSpam = async () => {
    if (!reporting) return;
    setBusy(true);
    try {
      const res = await fetch("/api/platform/speaking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "report_spam",
          roomId: reporting.roomId,
          targetUserId: reporting.userId,
          reason,
        }),
      });
      if (res.ok) {
        addToast(
          "Spam bildirimi iletildi. Ders kaydı otomatik olarak başlatıldı ve öğretmenler bilgilendirildi.",
          "warning"
        );
        setReporting(null);
        await refresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newTopic.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/platform/speaking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_room",
          title: newTitle.trim(),
          topic: newTopic.trim(),
          level: newLevel,
        }),
      });
      if (res.ok) {
        addToast("Yeni Speaking Club odası açıldı!", "success");
        setCreatingRoom(false);
        setNewTitle("");
        setNewTopic("");
        await refresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const spokenWordCount = liveTranscript ? liveTranscript.split(/\s+/).filter(Boolean).length : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Speaking Club Lobisi"
    >
      <button
        type="button"
        aria-label="Kapat"
        onClick={() => setSpeakingSheetOpen(false)}
        className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]"
      />

      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        transition={{ type: "spring", damping: 32, stiffness: 320 }}
        className="relative flex h-[90vh] w-full flex-col overflow-hidden rounded-t-[28px] border-t border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex justify-center pb-1 pt-2.5">
          <div className="h-1.5 w-14 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Sheet Header */}
        <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
              <Radio className="h-5 w-5 animate-pulse" />
            </div>
            <div>
              <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
                Speaking Club Lobisi
                <Badge variant="success">CANLI SES</Badge>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Odaya katıl, konuşma kartlarıyla pratik yap ve mikrofonunu ortadaki butondan yönet
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isStaff ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setCreatingRoom((v) => !v)}
                className="gap-1"
              >
                <Plus className="h-3.5 w-3.5" />
                Oda Aç
              </Button>
            ) : null}
            <button
              type="button"
              onClick={() => setSpeakingSheetOpen(false)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
              aria-label="Kapat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Teacher Create Room Form */}
        {creatingRoom && isStaff ? (
          <form
            onSubmit={handleCreateRoom}
            className="mx-4 mt-3 space-y-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5 dark:border-emerald-900 dark:bg-emerald-950/30"
          >
            <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
              Yeni Speaking Club Odası Aç
            </p>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
              <Input
                label="Oda Adı"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Daily Fluency Room"
                required
              />
              <Input
                label="Konuşma Konusu"
                value={newTopic}
                onChange={(e) => setNewTopic(e.target.value)}
                placeholder="Tech, movies & daily habits"
                required
              />
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Seviye
                </label>
                <select
                  value={newLevel}
                  onChange={(e) => setNewLevel(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  {["A1", "A2", "B1", "B2", "C1", "C2"].map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" size="sm" variant="ghost" onClick={() => setCreatingRoom(false)}>
                İptal
              </Button>
              <Button type="submit" size="sm" disabled={busy}>
                Odayı Aç
              </Button>
            </div>
          </form>
        ) : null}

        {/* Active Room Banner + Speaking Prompts + Live Speech-to-Text Coach */}
        {activeRoom ? (
          <div className="mx-4 mt-3 space-y-2.5 rounded-2xl border border-emerald-300 bg-emerald-50/80 p-3.5 dark:border-emerald-800 dark:bg-emerald-950/40">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Şu an odadasın · {myMicMuted ? "Mikrofon Kapalı" : "Mikrofon Açık (Konuşuyor)"}
                </p>
                <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                  {activeRoom.title}
                </p>
                <p className="truncate text-xs text-emerald-800/80 dark:text-emerald-200/80">
                  Konu: {activeRoom.topic}
                </p>
              </div>
              <div className="flex shrink-0 gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant={coachActive ? "primary" : "outline"}
                  onClick={toggleSpeechCoach}
                  className="gap-1 text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {coachActive ? "Canlı Altyazı Açık" : "Telaffuz Koçu"}
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  disabled={busy}
                  onClick={() => void handleLeave(activeRoom.id)}
                  className="gap-1"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Ayrıl
                </Button>
              </div>
            </div>

            {/* Discussion Starter Prompts */}
            <div className="rounded-xl bg-white/90 p-2.5 text-xs dark:bg-slate-900/90">
              <p className="mb-1 flex items-center gap-1 font-bold text-slate-700 dark:text-slate-200">
                <MessageSquareQuote className="h-3.5 w-3.5 text-emerald-600" />
                Konuşma Başlatıcı Sorular ({activeRoom.level}):
              </p>
              <ul className="list-inside list-disc space-y-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                {(DISCUSSION_PROMPTS_BY_LEVEL[activeRoom.level] || DISCUSSION_PROMPTS_BY_LEVEL.B1).map(
                  (q) => (
                    <li key={q}>{q}</li>
                  )
                )}
              </ul>
            </div>

            {coachActive || liveTranscript ? (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/80 p-2.5 text-xs dark:border-indigo-900 dark:bg-indigo-950/40">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-indigo-800 dark:text-indigo-300">
                    Canlı İngilizce Konuşma Transkripti
                  </span>
                  <Badge variant="default">{spokenWordCount} kelime konuşuldu</Badge>
                </div>
                <p className="mt-1 italic text-slate-700 dark:text-slate-200">
                  {liveTranscript || "İngilizce konuşmaya başlayın, kelimeleriniz anlık algılanacaktır..."}
                </p>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Vertical Dropdown Room List */}
        <div className="mx-auto w-full max-w-4xl flex-1 space-y-3 overflow-y-auto px-4 py-4 pb-28">
          <p className="px-1 text-xs font-bold uppercase tracking-wide text-slate-500">
            Aktif Sesli Odalar ({speakingRooms.length})
          </p>

          {speakingRooms.length === 0 ? (
            <Card className="border-dashed p-10 text-center text-xs text-slate-400">
              Henüz açık bir Speaking Club odası bulunmuyor.
              {isStaff ? " Sağ üstteki 'Oda Aç' butonuyla ilk sesli odayı başlatabilirsiniz." : ""}
            </Card>
          ) : (
            speakingRooms.map((room) => {
              const joined = activeSpeakingRoomId === room.id;
              const expanded = expandedId === room.id || joined;
              const canCloseRoom = isSuperAdmin || room.createdBy === data.user.id;

              return (
                <Card
                  key={room.id}
                  className={cn(
                    "overflow-hidden p-0 transition-colors",
                    joined
                      ? "border-emerald-500 ring-2 ring-emerald-500/20"
                      : "border-slate-200 dark:border-slate-800"
                  )}
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setExpandedId((cur) => (cur === room.id ? null : room.id))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setExpandedId((cur) => (cur === room.id ? null : room.id));
                      }
                    }}
                    className="flex cursor-pointer items-start justify-between gap-3 p-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{room.level}</Badge>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          <Users className="h-3.5 w-3.5" />
                          {room.activeCount} kişi
                        </span>
                        {room.isRecordingActive ? (
                          <span className="inline-flex animate-pulse items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                            <Radio className="h-3 w-3" />
                            KAYIT AKTİF (REC)
                          </span>
                        ) : null}
                      </div>
                      <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {room.title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                        <span className="font-semibold">Konu:</span> {room.topic}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {joined ? (
                        <Badge variant="success">Odadasın</Badge>
                      ) : (
                        <Button
                          size="sm"
                          variant="accent"
                          disabled={busy}
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleJoin(room.id);
                          }}
                        >
                          Katıl
                        </Button>
                      )}
                      {canCloseRoom ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleCloseRoom(room.id);
                          }}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Odayı Kapat"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      ) : null}
                      {expanded ? (
                        <ChevronUp className="h-4 w-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-slate-400" />
                      )}
                    </div>
                  </div>

                  {expanded ? (
                    <div className="space-y-3 border-t border-slate-100 px-4 py-3.5 dark:border-slate-800">
                      <div>
                        <p className="mb-1.5 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                          <Award className="h-3.5 w-3.5 text-amber-500" />
                          Odadaki Öğretmenler ({room.teachers.length})
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {room.teachers.length > 0 ? (
                            room.teachers.map((teacher) => (
                              <span
                                key={teacher.id}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/70 px-2.5 py-1 text-xs font-semibold text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
                              >
                                {teacher.name}
                                {!teacher.isMuted ? (
                                  <Mic className="h-3 w-3 text-emerald-600" />
                                ) : null}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs italic text-slate-400">
                              Henüz öğretmen katılmadı
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/40">
                        <p className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-slate-500">
                          <span>
                            {isStaff
                              ? `Odadaki Öğrenciler (${room.participants.length})`
                              : "Diğer Katılımcılar (Gizlilik Korumalı)"}
                          </span>
                          {!isStaff ? (
                            <span className="text-[10px] font-normal normal-case">
                              İsimler gizlidir
                            </span>
                          ) : null}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {room.participants.length === 0 ? (
                            <span className="text-xs italic text-slate-400">
                              Odada başka öğrenci yok.
                            </span>
                          ) : (
                            room.participants.map((p) => (
                              <span
                                key={p.id}
                                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                              >
                                <ShieldAlert className="h-3.5 w-3.5 text-slate-400" />
                                <span className="font-medium">
                                  {p.label} {p.isMe ? "(Sen)" : ""}
                                </span>
                                {!p.isMe ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setReporting({ roomId: room.id, userId: p.id })
                                    }
                                    className="font-semibold text-rose-600 hover:underline dark:text-rose-400"
                                  >
                                    Spam Bildir
                                  </button>
                                ) : null}
                              </span>
                            ))
                          )}
                        </div>
                      </div>

                      {reporting?.roomId === room.id ? (
                        <div className="space-y-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3 dark:border-rose-900 dark:bg-rose-950/40">
                          <p className="flex items-start gap-1.5 text-xs font-medium text-rose-800 dark:text-rose-200">
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                            Bir öğrenciyi spamladığınızda ders kaydı otomatik olarak başlatılır ve öğretmenlere bildirilir.
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <select
                              value={reason}
                              onChange={(e) => setReason(e.target.value)}
                              className="min-w-[200px] flex-1 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs dark:border-rose-900 dark:bg-slate-900"
                            >
                              {SPAM_REASONS.map((r) => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              ))}
                            </select>
                            <Button
                              size="sm"
                              variant="danger"
                              disabled={busy}
                              onClick={() => void handleReportSpam()}
                            >
                              Spamla & Kaydı Başlat
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setReporting(null)}
                            >
                              İptal
                            </Button>
                          </div>
                        </div>
                      ) : null}

                      {isStaff && room.spamReports.length > 0 ? (
                        <div className="space-y-1.5 rounded-2xl border border-rose-300 bg-rose-50/80 p-3 dark:border-rose-900 dark:bg-rose-950/50">
                          <p className="flex items-center gap-1.5 text-xs font-bold text-rose-700 dark:text-rose-300">
                            <ShieldAlert className="h-4 w-4" />
                            Öğretmen Spam Bildirimleri ({room.spamReports.length})
                          </p>
                          {room.spamReports.map((rep) => (
                            <p key={rep.id} className="text-xs text-rose-800 dark:text-rose-200">
                              • <strong>{rep.targetName}</strong> ({rep.reporterName} bildirdi):{" "}
                              {rep.reason} —{" "}
                              {new Date(rep.createdAt).toLocaleTimeString("tr-TR", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </p>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </Card>
              );
            })
          )}
        </div>

        {/* CENTERED MICROPHONE FAB */}
        <div className="pointer-events-none absolute inset-x-0 bottom-4 z-50 flex flex-col items-center gap-1.5">
          <span className="rounded-full bg-slate-900/80 px-3 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
            {effectiveMuted
              ? "Mikrofon Sessizde (Açmak için dokun)"
              : "Mikrofon Açık (Sessize almak için dokun)"}
          </span>
          <button
            type="button"
            onClick={() => void handleToggleMic()}
            aria-pressed={!effectiveMuted}
            aria-label={effectiveMuted ? "Mikrofonu Aç" : "Mikrofonu Sessize Al"}
            className={cn(
              "pointer-events-auto flex h-16 w-16 items-center justify-center rounded-full shadow-2xl transition-all active:scale-95",
              effectiveMuted
                ? "bg-rose-600 text-white shadow-rose-600/40 ring-4 ring-rose-200 dark:ring-rose-950"
                : "bg-emerald-500 text-white shadow-emerald-500/40 ring-4 ring-emerald-200 dark:ring-emerald-950"
            )}
          >
            {effectiveMuted ? <MicOff className="h-7 w-7" /> : <Mic className="h-7 w-7" />}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
