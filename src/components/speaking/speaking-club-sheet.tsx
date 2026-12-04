"use client";

import * as React from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  KeyRound,
  Link2,
  LogOut,
  MessageSquareQuote,
  Mic,
  MicOff,
  Pencil,
  Plus,
  Radio,
  ShieldAlert,
  Sparkles,
  Trash2,
  Users,
  Video,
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

function detectMeetingProvider(url: string): string {
  const lower = url.toLowerCase();
  if (lower.includes("meet.google.com")) return "Google Meet";
  if (lower.includes("zoom.us") || lower.includes("zoom.com")) return "Zoom";
  if (lower.includes("teams.microsoft.com") || lower.includes("teams.live.com")) {
    return "Microsoft Teams";
  }
  if (lower.includes("jit.si")) return "Jitsi Meet";
  return "Canlı Ders Linki";
}

function PasscodeCopyCard({ passcode }: { passcode: string }) {
  const { addToast } = useToast();
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(passcode);
      setCopied(true);
      addToast("Oda şifresi panoya kopyalandı.", "success");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      addToast("Şifre kopyalanamadı, lütfen manuel seçin.", "error");
    }
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="rounded-2xl border border-[#4D8DBA]/25 bg-[#97D7FF]/20 p-3.5 dark:border-[#97D7FF]/25 dark:bg-[#052638]/90"
    >
      <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-[#086288] dark:text-[#97D7FF]">
        <KeyRound className="h-3.5 w-3.5" />
        Oda şifresi / katılım kodu
      </p>

      <div className="flex flex-wrap items-center gap-1.5">
        {Array.from(passcode).map((char, idx) =>
          char === " " ? (
            <span key={`${idx}-sp`} className="w-2" />
          ) : (
            <span
              key={`${idx}-${char}`}
              className="tabular-nums flex h-10 min-w-[2.2rem] items-center justify-center rounded-lg border border-[#4D8DBA]/30 bg-white px-2 font-mono text-lg font-extrabold tracking-tight text-[#062B3D] shadow-sm dark:border-[#97D7FF]/30 dark:bg-[#086288]/50 dark:text-[#FFEFC4]"
            >
              {char}
            </span>
          )
        )}
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#086288] px-5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#064E6C] active:scale-95 dark:bg-[#4D8DBA] dark:hover:bg-[#086288]"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Kodu kopyalandı" : "Kodu kopyala"}
        </button>
      </div>
    </div>
  );
}

function LiveMeetingPanel({
  meetingUrl,
  meetingPasscode,
  onLaunch,
}: {
  meetingUrl: string | null;
  meetingPasscode: string | null;
  onLaunch: (url: string) => void;
}) {
  const { addToast } = useToast();
  const [linkCopied, setLinkCopied] = React.useState(false);

  if (!meetingUrl && !meetingPasscode) return null;

  const provider = meetingUrl ? detectMeetingProvider(meetingUrl) : null;

  const handleCopyUrl = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!meetingUrl) return;
    try {
      await navigator.clipboard.writeText(meetingUrl);
      setLinkCopied(true);
      addToast("Ders linki kopyalandı.", "success");
      window.setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      addToast("Bağlantı kopyalanamadı.", "error");
    }
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="space-y-2.5 rounded-2xl border border-[#4D8DBA]/30 bg-white/85 p-3.5 dark:border-[#4D8DBA]/30 dark:bg-[#041D2B]/90"
    >
      {meetingUrl ? (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFEFC4] px-2.5 py-0.5 text-[10px] font-extrabold text-[#086288]">
                <Video className="h-3 w-3" />
                {provider}
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#4D8DBA] dark:text-[#97D7FF]">
                Canlı Ses / Görüntü
              </span>
            </div>
            <p className="mt-1 truncate font-mono text-[11px] text-slate-600 dark:text-[#B9DCF2]">
              {meetingUrl}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyUrl}
              title="Linki Kopyala"
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#4D8DBA]/30 bg-white px-2.5 text-xs font-semibold text-[#086288] transition hover:bg-[#97D7FF]/20 dark:border-[#97D7FF]/25 dark:bg-[#086288]/30 dark:text-[#97D7FF]"
            >
              {linkCopied ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
            </button>
            <Button
              type="button"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onLaunch(meetingUrl);
              }}
              className="gap-1.5"
            >
              Canlı Derse Katıl
              <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      ) : null}

      {meetingPasscode ? <PasscodeCopyCard passcode={meetingPasscode} /> : null}
    </div>
  );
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
  const [newMeetingUrl, setNewMeetingUrl] = React.useState("");
  const [newPasscode, setNewPasscode] = React.useState("");

  const [editingRoomId, setEditingRoomId] = React.useState<string | null>(null);
  const [editTitle, setEditTitle] = React.useState("");
  const [editTopic, setEditTopic] = React.useState("");
  const [editLevel, setEditLevel] = React.useState("B1");
  const [editMeetingUrl, setEditMeetingUrl] = React.useState("");
  const [editPasscode, setEditPasscode] = React.useState("");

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
      addToast(
        "Tarayıcınız canlı ses tanıma (Web Speech API) özelliğini desteklemiyor (Chrome/Edge önerilir).",
        "info"
      );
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

  const handleJoin = async (roomId: string, silent = false) => {
    setBusy(true);
    try {
      const res = await fetch("/api/platform/speaking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "join", roomId, isMuted: preJoinMicMuted }),
      });
      if (res.ok) {
        if (!silent) addToast("Speaking Club odasına katıldın!", "success");
        await refresh();
      } else {
        const err = await res.json().catch(() => ({}));
        if (!silent) addToast(err.error || "Odaya katılınamadı.", "error");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleLaunchExternalMeeting = (roomId: string, url: string) => {
    // Open immediately inside user gesture so Safari/iOS does not block the tab
    window.open(url, "_blank", "noopener,noreferrer");
    if (activeSpeakingRoomId !== roomId) {
      void handleJoin(roomId, true);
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
      addToast("Speaking Club odasından ayrıldın.", "info");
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
      } else {
        const err = await res.json().catch(() => ({}));
        addToast(err.error || "Oda kapatılamadı.", "error");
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
          meetingUrl: newMeetingUrl.trim() || null,
          meetingPasscode: newPasscode.trim() || null,
        }),
      });
      if (res.ok) {
        addToast("Yeni Speaking Club odası açıldı!", "success");
        setCreatingRoom(false);
        setNewTitle("");
        setNewTopic("");
        setNewMeetingUrl("");
        setNewPasscode("");
        await refresh();
      } else {
        const err = await res.json().catch(() => ({}));
        addToast(err.error || "Oda oluşturulamadı.", "error");
      }
    } finally {
      setBusy(false);
    }
  };

  const startEditingRoom = (room: (typeof speakingRooms)[number]) => {
    setEditingRoomId(room.id);
    setExpandedId(room.id);
    setEditTitle(room.title);
    setEditTopic(room.topic);
    setEditLevel(room.level || "B1");
    setEditMeetingUrl(room.meetingUrl || "");
    setEditPasscode(room.meetingPasscode || "");
  };

  const handleUpdateRoom = async (e: React.FormEvent, roomId: string) => {
    e.preventDefault();
    if (!editTitle.trim() || !editTopic.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/platform/speaking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_room",
          roomId,
          title: editTitle.trim(),
          topic: editTopic.trim(),
          level: editLevel,
          meetingUrl: editMeetingUrl.trim() || null,
          meetingPasscode: editPasscode.trim() || null,
        }),
      });
      if (res.ok) {
        addToast("Speaking Club odası güncellendi!", "success");
        setEditingRoomId(null);
        await refresh();
      } else {
        const err = await res.json().catch(() => ({}));
        addToast(err.error || "Oda güncellenemedi.", "error");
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
        className="absolute inset-0 bg-[#03131D]/70 backdrop-blur-[3px]"
      />

      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        transition={{ type: "spring", damping: 32, stiffness: 320 }}
        className="relative flex h-[90vh] w-full flex-col overflow-hidden rounded-t-[28px] border-t border-[#4D8DBA]/30 bg-[#F4F9FD] shadow-2xl dark:border-[#97D7FF]/20 dark:bg-[#041824]"
      >
        <div className="flex justify-center pb-1 pt-2.5">
          <div className="h-1.5 w-14 rounded-full bg-[#4D8DBA]/40 dark:bg-[#97D7FF]/30" />
        </div>

        {/* Sheet Header */}
        <div className="flex items-center justify-between border-b border-[#4D8DBA]/20 px-4 py-3 dark:border-[#97D7FF]/15">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#086288] text-[#FFEFC4] shadow-sm">
              <Radio className="h-5 w-5 animate-pulse" />
            </div>
            <div>
              <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
                Speaking Club Lobisi
                <Badge variant="success">CANLI ODA</Badge>
              </h2>
              <p className="text-xs text-slate-600 dark:text-[#97D7FF]/80">
                Google Meet / Zoom bağlantısı ve şifre ile canlı odaya bağlan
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
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#4D8DBA]/15 text-[#086288] hover:bg-[#4D8DBA]/25 dark:bg-[#086288]/50 dark:text-[#97D7FF]"
              aria-label="Kapat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Sheet Body */}
        <div className="mx-auto w-full max-w-4xl flex-1 space-y-3 overflow-y-auto px-4 py-4 pb-28">
          {/* Teacher Create Room Form */}
          {creatingRoom && isStaff ? (
            <form
              onSubmit={handleCreateRoom}
              className="space-y-3 rounded-2xl border border-[#4D8DBA]/35 bg-white p-4 shadow-sm dark:border-[#97D7FF]/25 dark:bg-[#062435]"
            >
              <p className="text-xs font-extrabold uppercase tracking-wide text-[#086288] dark:text-[#FFEFC4]">
                Yeni Speaking Club Odası Aç
              </p>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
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
                  placeholder="Movies, AI & Daily Habits"
                  required
                />
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-[#97D7FF]">
                    Seviye
                  </label>
                  <select
                    value={newLevel}
                    onChange={(e) => setNewLevel(e.target.value)}
                    className="h-11 w-full rounded-[14px] border border-[#4D8DBA]/30 bg-white px-3 text-xs font-semibold text-slate-900 dark:border-[#97D7FF]/20 dark:bg-[#041824] dark:text-white"
                  >
                    {["A1", "A2", "B1", "B2", "C1", "C2"].map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                <Input
                  label="Canlı Ders Linki (Google Meet / Zoom / Teams)"
                  type="url"
                  value={newMeetingUrl}
                  onChange={(e) => setNewMeetingUrl(e.target.value)}
                  placeholder="https://meet.google.com/xxx-yyyy-zzz veya https://zoom.us/j/..."
                />
                <Input
                  label="Oda Şifresi / Katılım Kodu (Opsiyonel)"
                  value={newPasscode}
                  onChange={(e) => setNewPasscode(e.target.value)}
                  placeholder="Örn: 592649 veya ENGLISH24"
                  maxLength={64}
                />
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

          {/* Active Room Banner + Live Meeting Launcher + Copyable Passcode + Discussion Prompts */}
          {activeRoom ? (
            <div className="space-y-3 rounded-2xl border border-[#4D8DBA]/45 bg-gradient-to-br from-[#086288]/12 via-[#97D7FF]/18 to-[#FFEFC4]/25 p-4 dark:border-[#97D7FF]/30 dark:from-[#086288]/55 dark:via-[#06293C] dark:to-[#041824]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#086288] dark:text-[#FFEFC4]">
                    Şu an odadasın · {myMicMuted ? "Mikrofon Kapalı" : "Mikrofon Açık (Konuşuyor)"}
                  </p>
                  <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                    {activeRoom.title}
                  </p>
                  <p className="truncate text-xs text-slate-600 dark:text-[#97D7FF]">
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

              <LiveMeetingPanel
                meetingUrl={activeRoom.meetingUrl}
                meetingPasscode={activeRoom.meetingPasscode}
                onLaunch={(url) => handleLaunchExternalMeeting(activeRoom.id, url)}
              />

              {/* Discussion Starter Prompts */}
              <div className="rounded-xl border border-[#4D8DBA]/20 bg-white/90 p-3 text-xs dark:border-[#97D7FF]/15 dark:bg-[#041B29]/90">
                <p className="mb-1 flex items-center gap-1 font-bold text-[#086288] dark:text-[#FFEFC4]">
                  <MessageSquareQuote className="h-3.5 w-3.5 text-[#4D8DBA]" />
                  Konuşma Başlatıcı Sorular ({activeRoom.level}):
                </p>
                <ul className="list-inside list-disc space-y-0.5 text-[11px] text-slate-600 dark:text-[#B9DCF2]">
                  {(DISCUSSION_PROMPTS_BY_LEVEL[activeRoom.level] || DISCUSSION_PROMPTS_BY_LEVEL.B1).map(
                    (q) => (
                      <li key={q}>{q}</li>
                    )
                  )}
                </ul>
              </div>

              {coachActive || liveTranscript ? (
                <div className="rounded-xl border border-[#4D8DBA]/30 bg-[#97D7FF]/20 p-2.5 text-xs dark:border-[#97D7FF]/25 dark:bg-[#086288]/40">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#086288] dark:text-[#FFEFC4]">
                      Canlı İngilizce Konuşma Transkripti
                    </span>
                    <Badge variant="default">{spokenWordCount} kelime konuşuldu</Badge>
                  </div>
                  <p className="mt-1 italic text-slate-700 dark:text-[#F1F8FC]">
                    {liveTranscript ||
                      "İngilizce konuşmaya başlayın, kelimeleriniz anlık algılanacaktır..."}
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}

          <p className="px-1 pt-1 text-xs font-bold uppercase tracking-wide text-[#086288]/80 dark:text-[#97D7FF]/80">
            Aktif Speaking Club Odaları ({speakingRooms.length})
          </p>

          {speakingRooms.length === 0 ? (
            <Card className="border-dashed p-10 text-center text-xs text-slate-500 dark:text-slate-400">
              Henüz açık bir Speaking Club odası bulunmuyor.
              {isStaff ? " Sağ üstteki 'Oda Aç' butonuyla ilk odayı başlatabilirsiniz." : ""}
            </Card>
          ) : (
            speakingRooms.map((room) => {
              const joined = activeSpeakingRoomId === room.id;
              const expanded = expandedId === room.id || joined;
              const canManageRoom = isSuperAdmin || room.createdBy === data.user.id;
              const isEditing = editingRoomId === room.id;

              return (
                <Card
                  key={room.id}
                  className={cn(
                    "overflow-hidden p-0 transition-colors",
                    joined
                      ? "border-[#086288] ring-2 ring-[#97D7FF]/50 dark:border-[#97D7FF]"
                      : "border-[#4D8DBA]/25 dark:border-[#97D7FF]/15"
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
                      <div className="mb-1.5 flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{room.level}</Badge>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#086288] dark:text-[#97D7FF]">
                          <Users className="h-3.5 w-3.5" />
                          {room.activeCount} kişi
                        </span>
                        {room.meetingUrl ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FFEFC4] px-2 py-0.5 text-[10px] font-bold text-[#086288]">
                            <Video className="h-3 w-3" />
                            {detectMeetingProvider(room.meetingUrl)}
                          </span>
                        ) : null}
                        {room.meetingPasscode ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#97D7FF]/30 px-2 py-0.5 text-[10px] font-bold text-[#086288] dark:bg-[#086288]/60 dark:text-[#FFEFC4]">
                            <KeyRound className="h-3 w-3" />
                            Şifreli
                          </span>
                        ) : null}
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
                      <p className="mt-1 text-xs text-slate-600 dark:text-[#B9DCF2]">
                        <span className="font-semibold">Konu:</span> {room.topic}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {joined ? (
                        <Badge variant="success">Odadasın</Badge>
                      ) : (
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={busy}
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleJoin(room.id);
                          }}
                        >
                          Katıl
                        </Button>
                      )}
                      {canManageRoom ? (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (isEditing) setEditingRoomId(null);
                              else startEditingRoom(room);
                            }}
                            className="rounded-lg p-1.5 text-[#4D8DBA] hover:bg-[#97D7FF]/25 hover:text-[#086288] dark:text-[#97D7FF]"
                            title="Link ve Şifre Düzenle"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleCloseRoom(room.id);
                            }}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                            title="Odayı Kapat"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      ) : null}
                      {expanded ? (
                        <ChevronUp className="h-4 w-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-slate-400" />
                      )}
                    </div>
                  </div>

                  {expanded ? (
                    <div className="space-y-3 border-t border-[#4D8DBA]/15 px-4 py-3.5 dark:border-[#97D7FF]/12">
                      {/* Inline Edit Form for Creator / SuperAdmin */}
                      {isEditing && canManageRoom ? (
                        <form
                          onSubmit={(e) => void handleUpdateRoom(e, room.id)}
                          onClick={(e) => e.stopPropagation()}
                          className="space-y-2.5 rounded-2xl border border-[#4D8DBA]/35 bg-[#97D7FF]/15 p-3.5 dark:border-[#97D7FF]/25 dark:bg-[#052436]"
                        >
                          <p className="text-xs font-bold text-[#086288] dark:text-[#FFEFC4]">
                            Odayı, Canlı Bağlantıyı & Şifreyi Düzenle
                          </p>
                          <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                            <Input
                              label="Oda Adı"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              required
                            />
                            <Input
                              label="Konu"
                              value={editTopic}
                              onChange={(e) => setEditTopic(e.target.value)}
                              required
                            />
                            <div>
                              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-[#97D7FF]">
                                Seviye
                              </label>
                              <select
                                value={editLevel}
                                onChange={(e) => setEditLevel(e.target.value)}
                                className="h-11 w-full rounded-[14px] border border-[#4D8DBA]/30 bg-white px-3 text-xs text-slate-900 dark:border-[#97D7FF]/20 dark:bg-[#041824] dark:text-white"
                              >
                                {["A1", "A2", "B1", "B2", "C1", "C2"].map((l) => (
                                  <option key={l} value={l}>
                                    {l}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                            <Input
                              label="Canlı Ders Linki (Google Meet / Zoom)"
                              type="url"
                              value={editMeetingUrl}
                              onChange={(e) => setEditMeetingUrl(e.target.value)}
                              placeholder="https://meet.google.com/... veya https://zoom.us/..."
                            />
                            <Input
                              label="Oda Şifresi / Kodu (Opsiyonel)"
                              value={editPasscode}
                              onChange={(e) => setEditPasscode(e.target.value)}
                              placeholder="Boş bırakırsanız şifre kaldırılır"
                              maxLength={64}
                            />
                          </div>
                          <div className="flex justify-end gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => setEditingRoomId(null)}
                            >
                              İptal
                            </Button>
                            <Button type="submit" size="sm" disabled={busy}>
                              Değişiklikleri Kaydet
                            </Button>
                          </div>
                        </form>
                      ) : null}

                      {/* Live Meet/Zoom Link + Copyable Vercel-Style Passcode Tiles */}
                      <LiveMeetingPanel
                        meetingUrl={room.meetingUrl}
                        meetingPasscode={room.meetingPasscode}
                        onLaunch={(url) => handleLaunchExternalMeeting(room.id, url)}
                      />

                      <div>
                        <p className="mb-1.5 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-[#086288] dark:text-[#FFEFC4]">
                          <Award className="h-3.5 w-3.5 text-[#4D8DBA]" />
                          Odadaki Öğretmenler ({room.teachers.length})
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {room.teachers.length > 0 ? (
                            room.teachers.map((teacher) => (
                              <span
                                key={teacher.id}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-[#4D8DBA]/30 bg-[#FFEFC4]/70 px-2.5 py-1 text-xs font-semibold text-[#062B3D] dark:border-[#97D7FF]/25 dark:bg-[#086288]/50 dark:text-[#FFEFC4]"
                              >
                                {teacher.name}
                                {!teacher.isMuted ? (
                                  <Mic className="h-3 w-3 text-emerald-500" />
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

                      <div className="rounded-2xl border border-[#4D8DBA]/20 bg-white/75 p-3 dark:border-[#97D7FF]/15 dark:bg-[#03131D]/70">
                        <p className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-[#97D7FF]/80">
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
                                className="inline-flex items-center gap-2 rounded-xl border border-[#4D8DBA]/25 bg-white px-2.5 py-1 text-xs text-slate-700 dark:border-[#97D7FF]/20 dark:bg-[#062435] dark:text-[#F1F8FC]"
                              >
                                <ShieldAlert className="h-3.5 w-3.5 text-[#4D8DBA]" />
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
                              className="min-w-[200px] flex-1 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs dark:border-rose-900 dark:bg-[#041824]"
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
          <span className="rounded-full bg-[#062B3D]/90 px-3 py-0.5 text-[10px] font-semibold text-[#FFEFC4] backdrop-blur">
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
                : "bg-[#086288] text-[#FFEFC4] shadow-[#086288]/50 ring-4 ring-[#97D7FF]"
            )}
          >
            {effectiveMuted ? <MicOff className="h-7 w-7" /> : <Mic className="h-7 w-7" />}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
