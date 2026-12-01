"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  ExternalLink,
  FileText,
  Gamepad2,
  Loader2,
  MessageCircle,
  Paperclip,
  PhoneCall,
  Search,
  Send,
  ShieldCheck,
  Users,
  Video,
  X,
} from "lucide-react";
import { Badge, Button, Card, CardContent, Modal, useToast } from "@/components/ui";
import {
  usePlatform,
  type ConversationDTO,
  type EventDTO,
} from "@/lib/platform/platform-context";
import { cn } from "@/lib/utils";

interface ChatMessageDTO {
  id: string;
  scope: string;
  senderId: string;
  senderName: string;
  senderAvatar: string | null;
  body: string | null;
  pdf: { url: string; name: string; size: string } | null;
  lessonCall: { callId: string; eventId: string; eventTitle: string } | null;
  createdAt: string;
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

function formatClock(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString("tr-TR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export default function ContactPage() {
  const router = useRouter();
  const { addToast } = useToast();
  const {
    data,
    loading,
    isStaff,
    isSuperAdmin,
    refresh,
    setSpeakingSheetOpen,
    preJoinMicMuted,
  } = usePlatform();

  const [selectedKey, setSelectedKey] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [filterTab, setFilterTab] = React.useState<"all" | "direct" | "groups">("all");
  const [messages, setMessages] = React.useState<ChatMessageDTO[]>([]);
  const [loadingMsgs, setLoadingMsgs] = React.useState(false);

  const [text, setText] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [uploadingPdf, setUploadingPdf] = React.useState(false);

  const [callModalOpen, setCallModalOpen] = React.useState(false);
  const [selectedEventId, setSelectedEventId] = React.useState("");
  const [startingCall, setStartingCall] = React.useState(false);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const bottomRef = React.useRef<HTMLDivElement | null>(null);

  const conversations = React.useMemo(() => {
    const base = data?.conversations || [];
    return base.filter((c) => {
      if (filterTab === "direct" && c.scope !== "DIRECT") return false;
      if (filterTab === "groups" && c.scope === "DIRECT") return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          c.name.toLowerCase().includes(q) ||
          c.subtitle.toLowerCase().includes(q) ||
          (c.lastMessage || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data?.conversations, filterTab, search]);

  const activeConv: ConversationDTO | null = React.useMemo(() => {
    if (!selectedKey) return null;
    return (data?.conversations || []).find((c) => c.key === selectedKey) || null;
  }, [data?.conversations, selectedKey]);

  // Auto-select first conversation on desktop when none selected
  React.useEffect(() => {
    if (
      !selectedKey &&
      data?.conversations.length &&
      typeof window !== "undefined" &&
      window.innerWidth >= 768
    ) {
      setSelectedKey(data.conversations[0].key);
    }
  }, [data?.conversations, selectedKey]);

  const fetchMessages = React.useCallback(async (conv: ConversationDTO, silent = false) => {
    if (!silent) setLoadingMsgs(true);
    try {
      const res = await fetch(
        `/api/platform/chat?scope=${encodeURIComponent(conv.scope)}&targetId=${encodeURIComponent(conv.targetId)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const json = (await res.json()) as { messages: ChatMessageDTO[] };
        setMessages(json.messages || []);
      }
    } catch {
      // Ignore transient poll errors
    } finally {
      if (!silent) setLoadingMsgs(false);
    }
  }, []);

  React.useEffect(() => {
    if (!activeConv) {
      setMessages([]);
      return;
    }
    void fetchMessages(activeConv, false);
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchMessages(activeConv, true);
      }
    }, 2500);
    return () => window.clearInterval(id);
  }, [activeConv, fetchMessages]);

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, selectedKey]);

  const canSendPdf = isStaff && (isSuperAdmin || (data?.permissions.canSendPdf ?? true));
  const canStartCall = isStaff && (isSuperAdmin || (data?.permissions.canStartLessonCall ?? true));

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !text.trim() || sending) return;
    setSending(true);
    try {
      const res = await fetch("/api/platform/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_text",
          scope: activeConv.scope,
          targetId: activeConv.targetId,
          body: text.trim(),
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        addToast(err.error || "Mesaj gönderilemedi.", "error");
        return;
      }
      setText("");
      await fetchMessages(activeConv, true);
      void refresh();
    } finally {
      setSending(false);
    }
  };

  const handleUploadPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !activeConv) return;
    if (!canSendPdf) {
      addToast("PDF gönderme yetkiniz aktif değil.", "error");
      return;
    }

    setUploadingPdf(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", "pdf");
      const upRes = await fetch("/api/uploads", { method: "POST", body: fd });
      const upJson = await upRes.json();
      if (!upRes.ok) {
        addToast(upJson.error || "PDF yüklenemedi.", "error");
        return;
      }

      const sendRes = await fetch("/api/platform/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_pdf",
          scope: activeConv.scope,
          targetId: activeConv.targetId,
          pdfUrl: upJson.url,
          pdfName: upJson.originalName || file.name,
          pdfSize: `${Math.max(1, Math.round(file.size / 1024))} KB`,
          caption: text.trim() || undefined,
        }),
      });

      if (!sendRes.ok) {
        const err = await sendRes.json().catch(() => ({}));
        addToast(err.error || "PDF gönderilemedi.", "error");
        return;
      }

      setText("");
      addToast("PDF materyali gönderildi.", "success");
      await fetchMessages(activeConv, true);
      void refresh();
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleStartCall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !selectedEventId) return;
    setStartingCall(true);
    try {
      const res = await fetch("/api/platform/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "start_call",
          scope: activeConv.scope,
          targetId: activeConv.targetId,
          eventId: selectedEventId,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        addToast(json.error || "Ders çağrısı başlatılamadı.", "error");
        return;
      }
      addToast(
        `Ders çağrısı başlatıldı! (${json.recipientCount ?? 0} öğrenciye zil gönderildi)`,
        "success"
      );
      setCallModalOpen(false);
      setSelectedEventId("");
      await fetchMessages(activeConv, true);
      void refresh();
    } finally {
      setStartingCall(false);
    }
  };

  const handleEnterEventFromCall = async (eventId: string) => {
    const evt: EventDTO | undefined = data?.events.find((x) => x.id === eventId);
    if (!evt) {
      router.push("/events");
      return;
    }

    await fetch("/api/platform/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "join", eventId: evt.id }),
    }).catch(() => null);

    if (evt.delivery === "GOOGLE_MEET") {
      window.open(evt.targetLink, "_blank", "noopener,noreferrer");
      return;
    }

    if (evt.delivery === "SPEAKING_ROOM") {
      const roomId = evt.targetLink.startsWith("room:")
        ? evt.targetLink.replace("room:", "")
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
        await refresh();
      }
      setSpeakingSheetOpen(true);
      return;
    }

    router.push("/games");
  };

  if (loading || !data) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-brand-500" />
      </div>
    );
  }

  const events = data.events;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            İletişim & Mesajlar
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isStaff
              ? "Öğrencilerinize, sınıflarınıza veya özel gruplara mesaj, PDF materyali ve canlı ders çağrısı gönderin."
              : "Tüm kayıtlı öğretmenleriniz ve dahil olduğunuz sınıflarla anlık iletişim kurun."}
          </p>
        </div>
        {!isStaff && (
          <Badge variant="outline" className="gap-1.5 text-xs">
            <ShieldCheck className="h-3.5 w-3.5 text-brand-500" />
            Öğrenci mesajlaşması: yalnızca metin
          </Badge>
        )}
      </div>

      {/* WhatsApp-style Split Pane */}
      <div className="grid h-[calc(100dvh-13rem)] min-h-[520px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 md:grid-cols-[320px_1fr]">
        {/* Left List */}
        <aside
          className={cn(
            "flex flex-col border-r border-slate-200 dark:border-slate-800",
            activeConv ? "hidden md:flex" : "flex"
          )}
        >
          <div className="space-y-2.5 border-b border-slate-200 p-3 dark:border-slate-800">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Öğretmen, sınıf veya grup ara..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              {(
                [
                  { id: "all", label: "Tümü" },
                  { id: "direct", label: "Kişiler" },
                  { id: "groups", label: "Sınıf/Grup" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFilterTab(t.id)}
                  className={cn(
                    "rounded-lg py-1.5 text-xs font-semibold transition",
                    filterTab === t.id
                      ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white"
                      : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
            {conversations.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center text-sm text-slate-500">
                <MessageCircle className="h-8 w-8 text-slate-300" />
                <p>Eşleşen sohbet bulunamadı.</p>
              </div>
            ) : (
              conversations.map((conv) => {
                const selected = conv.key === selectedKey;
                return (
                  <button
                    key={conv.key}
                    type="button"
                    onClick={() => setSelectedKey(conv.key)}
                    className={cn(
                      "flex w-full items-center gap-3 px-3.5 py-3 text-left transition",
                      selected
                        ? "bg-brand-50/90 dark:bg-brand-950/40"
                        : "hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    )}
                  >
                    <div className="relative shrink-0">
                      {conv.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={conv.avatarUrl}
                          alt={conv.name}
                          className="h-11 w-11 rounded-full object-cover ring-2 ring-white dark:ring-slate-900"
                        />
                      ) : (
                        <div
                          className={cn(
                            "flex h-11 w-11 items-center justify-center rounded-full text-sm font-bold text-white",
                            conv.scope === "CLASS"
                              ? "bg-indigo-600"
                              : conv.scope === "GROUP"
                                ? "bg-violet-600"
                                : "bg-brand-600"
                          )}
                        >
                          {conv.scope === "DIRECT" ? (
                            getInitials(conv.name)
                          ) : conv.scope === "CLASS" ? (
                            <BookOpen className="h-5 w-5" />
                          ) : (
                            <Users className="h-5 w-5" />
                          )}
                        </div>
                      )}
                      {conv.scope === "DIRECT" && (
                        <span
                          className={cn(
                            "absolute bottom-0 right-0 h-3 w-3 rounded-full ring-2 ring-white dark:ring-slate-900",
                            conv.isOnline ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-600"
                          )}
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {conv.name}
                        </p>
                        {conv.lastAt && (
                          <span className="shrink-0 text-[11px] text-slate-400">
                            {formatClock(conv.lastAt)}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {conv.lastMessage || conv.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Thread */}
        <section
          className={cn(
            "flex flex-col bg-slate-50/70 dark:bg-slate-950/60",
            activeConv ? "flex" : "hidden md:flex"
          )}
        >
          {!activeConv ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-950/40 dark:text-brand-400">
                <MessageCircle className="h-8 w-8" />
              </div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Sohbet Seçin
              </h2>
              <p className="max-w-sm text-sm text-slate-500 dark:text-slate-400">
                Soldaki listeden bir öğretmen, sınıf veya özel grup seçerek mesajlaşmaya başlayın.
              </p>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedKey(null)}
                    className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 md:hidden"
                    aria-label="Sohbet listesine dön"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <div className="relative shrink-0">
                    {activeConv.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={activeConv.avatarUrl}
                        alt={activeConv.name}
                        className="h-10 w-10 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
                        {activeConv.scope === "DIRECT" ? (
                          getInitials(activeConv.name)
                        ) : (
                          <Users className="h-5 w-5" />
                        )}
                      </div>
                    )}
                    {activeConv.scope === "DIRECT" && (
                      <span
                        className={cn(
                          "absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-slate-900",
                          activeConv.isOnline ? "bg-emerald-500" : "bg-slate-300"
                        )}
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {activeConv.name}
                    </h2>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {activeConv.scope === "DIRECT"
                        ? activeConv.isOnline
                          ? "Çevrimiçi"
                          : activeConv.subtitle
                        : activeConv.subtitle}
                    </p>
                  </div>
                </div>

                {canStartCall && (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      setSelectedEventId(events[0]?.id || "");
                      setCallModalOpen(true);
                    }}
                    className="gap-1.5"
                  >
                    <PhoneCall className="h-4 w-4" />
                    <span className="hidden sm:inline">Ders Çağrısı</span>
                  </Button>
                )}
              </div>

              {/* Messages Feed */}
              <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
                {loadingMsgs ? (
                  <div className="flex h-full items-center justify-center">
                    <Loader2 className="h-6 w-6 animate-spin text-brand-500" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center text-center text-sm text-slate-400">
                    <p>Henüz mesaj yok. İlk mesajı siz yazın.</p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.senderId === data.user.id;
                    return (
                      <div
                        key={msg.id}
                        className={cn("flex flex-col", isMine ? "items-end" : "items-start")}
                      >
                        {!isMine && activeConv.scope !== "DIRECT" && (
                          <span className="mb-1 px-1 text-[11px] font-semibold text-slate-500">
                            {msg.senderName}
                          </span>
                        )}
                        <div
                          className={cn(
                            "max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm shadow-sm sm:max-w-[70%]",
                            isMine
                              ? "rounded-br-md bg-brand-600 text-white"
                              : "rounded-bl-md border border-slate-200 bg-white text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                          )}
                        >
                          {msg.lessonCall && (
                            <div
                              className={cn(
                                "mb-2 rounded-xl border p-3",
                                isMine
                                  ? "border-white/25 bg-white/10"
                                  : "border-emerald-200 bg-emerald-50/80 dark:border-emerald-800 dark:bg-emerald-950/40"
                              )}
                            >
                              <div className="flex items-center gap-2 font-semibold">
                                <PhoneCall className="h-4 w-4 shrink-0" />
                                <span>Canlı Ders Çağrısı</span>
                              </div>
                              <p className="mt-1 text-xs opacity-90">
                                {msg.lessonCall.eventTitle}
                              </p>
                              <button
                                type="button"
                                onClick={() => handleEnterEventFromCall(msg.lessonCall!.eventId)}
                                className={cn(
                                  "mt-2.5 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                                  isMine
                                    ? "bg-white text-brand-700 hover:bg-brand-50"
                                    : "bg-emerald-600 text-white hover:bg-emerald-700"
                                )}
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                                Etkinliğe Gir
                              </button>
                            </div>
                          )}

                          {msg.pdf && (
                            <a
                              href={msg.pdf.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={cn(
                                "mb-2 flex items-center gap-2.5 rounded-xl border p-2.5 transition",
                                isMine
                                  ? "border-white/25 bg-white/15 hover:bg-white/20"
                                  : "border-slate-200 bg-slate-50 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
                              )}
                            >
                              <FileText className="h-5 w-5 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-semibold">{msg.pdf.name}</p>
                                {msg.pdf.size && (
                                  <p className="text-[11px] opacity-80">PDF • {msg.pdf.size}</p>
                                )}
                              </div>
                              <ExternalLink className="h-4 w-4 shrink-0 opacity-80" />
                            </a>
                          )}

                          {msg.body && <p className="whitespace-pre-wrap break-words">{msg.body}</p>}
                          <div
                            className={cn(
                              "mt-1 text-right text-[10px]",
                              isMine ? "text-white/75" : "text-slate-400"
                            )}
                          >
                            {formatClock(msg.createdAt)}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {/* Composer */}
              <form
                onSubmit={handleSendText}
                className="flex items-center gap-2 border-t border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900"
              >
                {canSendPdf && (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/pdf"
                      className="hidden"
                      onChange={handleUploadPdf}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={uploadingPdf}
                      onClick={() => fileInputRef.current?.click()}
                      title="PDF Materyali Gönder"
                      aria-label="PDF Materyali Gönder"
                    >
                      {uploadingPdf ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Paperclip className="h-4 w-4" />
                      )}
                    </Button>
                  </>
                )}

                <input
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={
                    isStaff
                      ? "Mesaj yazın veya PDF ekleyin..."
                      : "Mesajınızı yazın (yalnızca metin)..."
                  }
                  className="h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />

                <Button
                  type="submit"
                  variant="primary"
                  size="icon"
                  disabled={!text.trim() || sending}
                  aria-label="Gönder"
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </form>
            </>
          )}
        </section>
      </div>

      {/* Teacher Lesson Call Modal */}
      <Modal
        isOpen={callModalOpen}
        onClose={() => setCallModalOpen(false)}
        title="Ders Çağrısı Başlat"
        description={
          activeConv
            ? `"${activeConv.name}" sohbetindeki öğrencilerin cihazları çalacak ve tek tıkla seçtiğiniz etkinliğe yönlendirilecekler.`
            : undefined
        }
      >
        <form onSubmit={handleStartCall} className="space-y-4">
          {events.length === 0 ? (
            <Card>
              <CardContent className="py-6 text-center text-sm text-slate-500">
                Önce Etkinlikler sayfasından bir etkinlik oluşturun.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Çağrıya Bağlanacak Etkinlik
              </label>
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {events.map((evt) => {
                  const chosen = selectedEventId === evt.id;
                  return (
                    <button
                      key={evt.id}
                      type="button"
                      onClick={() => setSelectedEventId(evt.id)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl border p-3 text-left transition",
                        chosen
                          ? "border-brand-500 bg-brand-50/70 dark:bg-brand-950/40"
                          : "border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                      )}
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300">
                        {evt.delivery === "GOOGLE_MEET" ? (
                          <Video className="h-4 w-4" />
                        ) : evt.delivery === "INTERNAL_GAME" ? (
                          <Gamepad2 className="h-4 w-4" />
                        ) : (
                          <PhoneCall className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {evt.title}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {evt.delivery === "GOOGLE_MEET"
                            ? "Google Meet"
                            : evt.delivery === "SPEAKING_ROOM"
                              ? "Speaking Club Odası"
                              : "Oyun Alanı"}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCallModalOpen(false)}>
              <X className="mr-1 h-4 w-4" />
              Vazgeç
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={!selectedEventId || startingCall}
              isLoading={startingCall}
            >
              <PhoneCall className="mr-1.5 h-4 w-4" />
              Çağrıyı Başlat
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
