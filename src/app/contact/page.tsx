"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  Clock,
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
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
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
  optimistic?: boolean;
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

function hasMessageListChanged(prev: ChatMessageDTO[], next: ChatMessageDTO[]): boolean {
  const realPrev = prev.filter((m) => !m.optimistic);
  if (realPrev.length !== next.length) return true;
  if (realPrev.length === 0) return false;
  return (
    realPrev[0]?.id !== next[0]?.id ||
    realPrev[realPrev.length - 1]?.id !== next[next.length - 1]?.id ||
    realPrev.some((m, i) => m.id !== next[i]?.id)
  );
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
  const [loadingInitial, setLoadingInitial] = React.useState(false);

  const [text, setText] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [uploadingPdf, setUploadingPdf] = React.useState(false);

  const [callModalOpen, setCallModalOpen] = React.useState(false);
  const [selectedEventId, setSelectedEventId] = React.useState("");
  const [startingCall, setStartingCall] = React.useState(false);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const bottomRef = React.useRef<HTMLDivElement | null>(null);

  // Per-conversation memory cache so switching chats is instant with zero spinner flashes
  const cacheRef = React.useRef<Record<string, ChatMessageDTO[]>>({});
  const loadedKeysRef = React.useRef<Set<string>>(new Set());
  const prevMsgCountRef = React.useRef<number>(0);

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

  const convScope = activeConv?.scope ?? null;
  const convTargetId = activeConv?.targetId ?? null;
  const convCacheKey = convScope && convTargetId ? `${convScope}:${convTargetId}` : null;
  const myUserId = data?.user.id ?? null;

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

  const syncThread = React.useCallback(
    async (
      scope: string,
      targetId: string,
      cacheKey: string,
      options?: { silent?: boolean; signal?: AbortSignal }
    ) => {
      const silent = Boolean(options?.silent);
      if (!silent && !loadedKeysRef.current.has(cacheKey)) {
        setLoadingInitial(true);
      }
      try {
        const res = await fetch(
          `/api/platform/chat?scope=${encodeURIComponent(scope)}&targetId=${encodeURIComponent(targetId)}`,
          { cache: "no-store", signal: options?.signal }
        );
        if (res.ok) {
          const json = (await res.json()) as { messages: ChatMessageDTO[] };
          const serverMessages = json.messages || [];
          cacheRef.current[cacheKey] = serverMessages;
          loadedKeysRef.current.add(cacheKey);
          setMessages((prev) =>
            hasMessageListChanged(prev, serverMessages) ? serverMessages : prev
          );
        }
      } catch {
        // Ignore aborted or transient fetch errors without disrupting existing messages
      } finally {
        if (!options?.signal?.aborted) {
          setLoadingInitial(false);
        }
      }
    },
    []
  );

  // Depend ONLY on primitive conversation keys (never on object references that change on poll!)
  React.useEffect(() => {
    if (!convScope || !convTargetId || !convCacheKey) {
      setMessages([]);
      setLoadingInitial(false);
      return;
    }

    const controller = new AbortController();
    const cached = cacheRef.current[convCacheKey];
    if (cached) {
      setMessages(cached);
      setLoadingInitial(false);
      prevMsgCountRef.current = cached.length;
    } else {
      setMessages([]);
      prevMsgCountRef.current = 0;
    }

    void syncThread(convScope, convTargetId, convCacheKey, {
      silent: Boolean(cached),
      signal: controller.signal,
    });

    // Direct Supabase Realtime subscription for incoming messages on this specific conversation
    let cleanupRealtime: (() => void) | undefined;
    try {
      if (isSupabaseConfigured() && myUserId) {
        const dbTarget =
          convScope === "DIRECT" ? [myUserId, convTargetId].sort().join(":") : convTargetId;
        const supabase = createClient();
        const channel = supabase
          .channel(`dm-${convCacheKey}`)
          .on(
            "postgres_changes",
            {
              event: "INSERT",
              schema: "public",
              table: "chat_messages",
              filter: `target_id=eq.${dbTarget}`,
            },
            () => {
              void syncThread(convScope, convTargetId, convCacheKey, { silent: true });
            }
          )
          .subscribe();

        cleanupRealtime = () => {
          void supabase.removeChannel(channel);
        };
      }
    } catch {
      // Realtime optional fallback
    }

    // Calm 15s background sync only while tab is visible (no constant spinner or polling storm)
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void syncThread(convScope, convTargetId, convCacheKey, { silent: true });
      }
    }, 15_000);

    return () => {
      controller.abort();
      window.clearInterval(interval);
      cleanupRealtime?.();
    };
  }, [convScope, convTargetId, convCacheKey, myUserId, syncThread]);

  // Smooth scroll only when switching chats or when message count increases
  React.useEffect(() => {
    if (messages.length > prevMsgCountRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    prevMsgCountRef.current = messages.length;
  }, [messages.length]);

  React.useEffect(() => {
    if (selectedKey) {
      bottomRef.current?.scrollIntoView({ behavior: "auto" });
    }
  }, [selectedKey]);

  const canSendPdf = isStaff && (isSuperAdmin || (data?.permissions.canSendPdf ?? true));
  const canStartCall = isStaff && (isSuperAdmin || (data?.permissions.canStartLessonCall ?? true));

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!convScope || !convTargetId || !convCacheKey || !trimmed || sending || !data?.user) {
      return;
    }

    const tempId = `optimistic-${Date.now()}`;
    const optimisticMsg: ChatMessageDTO = {
      id: tempId,
      scope: convScope,
      senderId: data.user.id,
      senderName: data.user.name,
      senderAvatar: data.user.avatarUrl,
      body: trimmed,
      pdf: null,
      lessonCall: null,
      createdAt: new Date().toISOString(),
      optimistic: true,
    };

    // Instant Instagram Direct optimistic insert
    setText("");
    setMessages((prev) => [...prev, optimisticMsg]);
    setSending(true);

    try {
      const res = await fetch("/api/platform/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_text",
          scope: convScope,
          targetId: convTargetId,
          body: trimmed,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        setText(trimmed);
        addToast(err.error || "Mesaj gönderilemedi.", "error");
        return;
      }
      await syncThread(convScope, convTargetId, convCacheKey, { silent: true });
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setText(trimmed);
      addToast("Bağlantı hatası, mesaj gönderilemedi.", "error");
    } finally {
      setSending(false);
    }
  };

  const handleUploadPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !convScope || !convTargetId || !convCacheKey) return;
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
          scope: convScope,
          targetId: convTargetId,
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
      await syncThread(convScope, convTargetId, convCacheKey, { silent: true });
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleStartCall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convScope || !convTargetId || !convCacheKey || !selectedEventId) return;
    setStartingCall(true);
    try {
      const res = await fetch("/api/platform/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "start_call",
          scope: convScope,
          targetId: convTargetId,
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
      await syncThread(convScope, convTargetId, convCacheKey, { silent: true });
    } finally {
      setStartingCall(false);
    }
  };

  const handleEnterEventFromCall = (eventId: string) => {
    const evt: EventDTO | undefined = data?.events.find((x) => x.id === eventId);
    if (!evt) {
      router.push("/events");
      return;
    }

    // Synchronous open for Safari popup safety
    if (evt.delivery === "GOOGLE_MEET") {
      window.open(evt.targetLink, "_blank", "noopener,noreferrer");
    }

    void (async () => {
      await fetch("/api/platform/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "join", eventId: evt.id }),
      }).catch(() => null);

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
      } else if (evt.delivery !== "GOOGLE_MEET") {
        router.push("/games");
      }
    })();
  };

  if (loading || !data) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#086288] dark:text-[#97D7FF]" />
      </div>
    );
  }

  const events = data.events;

  return (
    <div className="space-y-3">
      {/* Compact Instagram Web Direct Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div>
          <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">
            Mesajlar
          </h1>
          <p className="text-xs text-slate-600 dark:text-[#97D7FF]/80">
            {isStaff
              ? "Öğrencilerin, sınıfların ve özel gruplarla anlık mesajlaşma, PDF & canlı ders çağrısı"
              : "Öğretmenlerin ve dahil olduğun sınıflarla anlık mesajlaşma"}
          </p>
        </div>
        {!isStaff && (
          <Badge variant="outline" className="gap-1.5 text-[11px]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#086288] dark:text-[#97D7FF]" />
            Yalnızca yazılı mesajlaşma
          </Badge>
        )}
      </div>

      {/* Instagram Web Direct Split Inbox */}
      <div className="grid h-[calc(100dvh-11.5rem)] min-h-[540px] overflow-hidden rounded-[26px] border border-[#4D8DBA]/30 bg-white/95 shadow-glass dark:border-[#97D7FF]/18 dark:bg-[#051F2E]/95 md:grid-cols-[340px_1fr]">
        {/* Left Conversation List */}
        <aside
          className={cn(
            "flex min-h-0 flex-col border-r border-[#4D8DBA]/20 dark:border-[#97D7FF]/15",
            activeConv ? "hidden md:flex" : "flex"
          )}
        >
          <div className="space-y-3 border-b border-[#4D8DBA]/15 p-4 dark:border-[#97D7FF]/12">
            <div className="flex items-center justify-between">
              <span className="truncate text-sm font-black tracking-tight text-[#086288] dark:text-[#FFEFC4]">
                {data.user.name}
              </span>
              <span className="rounded-full bg-[#97D7FF]/25 px-2.5 py-0.5 text-[10px] font-bold text-[#086288] dark:bg-[#086288]/60 dark:text-[#97D7FF]">
                {conversations.length} sohbet
              </span>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4D8DBA]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ara..."
                className="h-10 w-full rounded-full border border-[#4D8DBA]/25 bg-[#F4F9FD] pl-10 pr-4 text-xs font-medium text-slate-900 outline-none focus:border-[#086288] dark:border-[#97D7FF]/20 dark:bg-[#03141E] dark:text-white"
              />
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-full bg-[#F4F9FD] p-1 dark:bg-[#03141E]">
              {(
                [
                  { id: "all", label: "Tümü" },
                  { id: "direct", label: "Kişiler" },
                  { id: "groups", label: "Sınıf / Grup" },
                ] as const
              ).map((tabItem) => (
                <button
                  key={tabItem.id}
                  type="button"
                  onClick={() => setFilterTab(tabItem.id)}
                  className={cn(
                    "rounded-full py-1.5 text-[11px] font-bold transition",
                    filterTab === tabItem.id
                      ? "bg-[#086288] text-white shadow-sm dark:bg-[#4D8DBA] dark:text-white"
                      : "text-slate-600 hover:text-[#086288] dark:text-[#97D7FF]/75 dark:hover:text-white"
                  )}
                >
                  {tabItem.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-2 py-2">
            {conversations.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 px-4 py-14 text-center text-xs text-slate-400">
                <MessageCircle className="h-8 w-8 text-[#4D8DBA]/60" />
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
                      "mb-1 flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition",
                      selected
                        ? "bg-[#97D7FF]/30 dark:bg-[#086288]/55"
                        : "hover:bg-[#97D7FF]/15 dark:hover:bg-[#086288]/25"
                    )}
                  >
                    <div className="relative shrink-0">
                      {conv.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={conv.avatarUrl}
                          alt={conv.name}
                          className="h-12 w-12 rounded-full object-cover ring-2 ring-[#4D8DBA]/35 dark:ring-[#97D7FF]/30"
                        />
                      ) : (
                        <div
                          className={cn(
                            "flex h-12 w-12 items-center justify-center rounded-full text-sm font-black ring-2 ring-offset-1 ring-offset-transparent",
                            conv.scope === "CLASS"
                              ? "bg-[#086288] text-[#FFEFC4] ring-[#4D8DBA]/40"
                              : conv.scope === "GROUP"
                                ? "bg-[#4D8DBA] text-white ring-[#97D7FF]/40"
                                : "bg-gradient-to-tr from-[#086288] via-[#4D8DBA] to-[#97D7FF] text-[#FFEFC4] ring-[#97D7FF]/40"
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
                            "absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full ring-2 ring-white dark:ring-[#051F2E]",
                            conv.isOnline ? "bg-[#97D7FF]" : "bg-slate-400"
                          )}
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                          {conv.name}
                        </p>
                        {conv.lastAt && (
                          <span className="tabular-nums shrink-0 text-[10px] font-medium text-[#4D8DBA] dark:text-[#97D7FF]/75">
                            {formatClock(conv.lastAt)}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-slate-500 dark:text-[#B9DCF2]/80">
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
            "flex min-h-0 flex-col bg-[#F7FBFE]/80 dark:bg-[#03141E]/80",
            activeConv ? "flex" : "hidden md:flex"
          )}
        >
          {!activeConv ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
              <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#4D8DBA]/35 bg-[#97D7FF]/20 text-[#086288] dark:border-[#97D7FF]/30 dark:bg-[#086288]/40 dark:text-[#FFEFC4]">
                <MessageCircle className="h-9 w-9" />
              </div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Mesajların
              </h2>
              <p className="max-w-sm text-xs text-slate-500 dark:text-[#97D7FF]/80">
                Sol taraftan bir öğretmen, sınıf veya özel grup seçerek anlık mesajlaşmaya başla.
              </p>
            </div>
          ) : (
            <>
              {/* Sticky Instagram Thread Header */}
              <div className="flex items-center justify-between gap-3 border-b border-[#4D8DBA]/18 bg-white/95 px-4 py-3 dark:border-[#97D7FF]/12 dark:bg-[#051F2E]/95">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedKey(null)}
                    className="rounded-full p-1.5 text-[#086288] hover:bg-[#97D7FF]/25 dark:text-[#97D7FF] md:hidden"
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
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-tr from-[#086288] to-[#4D8DBA] text-sm font-black text-[#FFEFC4]">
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
                          "absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-[#051F2E]",
                          activeConv.isOnline ? "bg-[#97D7FF]" : "bg-slate-400"
                        )}
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                      {activeConv.name}
                    </h2>
                    <p className="truncate text-[11px] font-medium text-[#4D8DBA] dark:text-[#97D7FF]">
                      {activeConv.scope === "DIRECT"
                        ? activeConv.isOnline
                          ? "Şu an çevrimiçi"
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
                    className="gap-1.5 rounded-full"
                  >
                    <PhoneCall className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Ders Çağrısı</span>
                  </Button>
                )}
              </div>

              {/* Instagram-style Message Feed (zero background loading flashes) */}
              <div className="flex-1 space-y-2 overflow-y-auto px-4 py-4">
                {loadingInitial && messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center gap-2 text-xs text-slate-400">
                    <Loader2 className="h-6 w-6 animate-spin text-[#086288] dark:text-[#97D7FF]" />
                    <span>Sohbet açılıyor...</span>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#97D7FF]/25 text-[#086288] dark:bg-[#086288]/50 dark:text-[#FFEFC4]">
                      {activeConv.scope === "DIRECT" ? (
                        <span className="text-lg font-black">{getInitials(activeConv.name)}</span>
                      ) : (
                        <Users className="h-6 w-6" />
                      )}
                    </div>
                    <p className="text-sm font-bold text-slate-800 dark:text-white">
                      {activeConv.name}
                    </p>
                    <p className="text-xs text-slate-400">
                      Henüz mesaj yok — merhaba diyerek sohbeti başlat!
                    </p>
                  </div>
                ) : (
                  messages.map((msg, idx) => {
                    const isMine = msg.senderId === data.user.id;
                    const prev = messages[idx - 1];
                    const sameSenderPrev = prev && prev.senderId === msg.senderId;

                    return (
                      <div
                        key={msg.id}
                        className={cn(
                          "flex flex-col",
                          isMine ? "items-end" : "items-start",
                          sameSenderPrev ? "mt-0.5" : "mt-2.5"
                        )}
                      >
                        {!isMine && !sameSenderPrev && activeConv.scope !== "DIRECT" && (
                          <span className="mb-1 px-2 text-[10px] font-bold text-[#4D8DBA] dark:text-[#97D7FF]">
                            {msg.senderName}
                          </span>
                        )}
                        <div
                          className={cn(
                            "max-w-[80%] rounded-[22px] px-4 py-2.5 text-sm shadow-sm transition-opacity sm:max-w-[68%]",
                            isMine
                              ? "rounded-br-md bg-[#086288] text-white"
                              : "rounded-bl-md border border-[#4D8DBA]/25 bg-white text-slate-900 dark:border-[#97D7FF]/15 dark:bg-[#072B40] dark:text-white",
                            msg.optimistic && "opacity-75"
                          )}
                        >
                          {msg.lessonCall && (
                            <div
                              className={cn(
                                "mb-2 rounded-2xl border p-3",
                                isMine
                                  ? "border-[#97D7FF]/35 bg-white/10"
                                  : "border-[#4D8DBA]/30 bg-[#97D7FF]/18 dark:border-[#97D7FF]/25 dark:bg-[#086288]/50"
                              )}
                            >
                              <div className="flex items-center gap-2 text-xs font-extrabold">
                                <PhoneCall className="h-4 w-4 shrink-0 text-[#FFEFC4]" />
                                <span>Canlı Ders Çağrısı</span>
                              </div>
                              <p className="mt-1 text-xs opacity-95">
                                {msg.lessonCall.eventTitle}
                              </p>
                              <button
                                type="button"
                                onClick={() => handleEnterEventFromCall(msg.lessonCall!.eventId)}
                                className={cn(
                                  "mt-2.5 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition",
                                  isMine
                                    ? "bg-[#FFEFC4] text-[#086288] hover:bg-white"
                                    : "bg-[#086288] text-[#FFEFC4] hover:bg-[#064E6D] dark:bg-[#4D8DBA] dark:text-white"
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
                                  ? "border-white/25 bg-white/12 hover:bg-white/20"
                                  : "border-[#4D8DBA]/25 bg-[#F4F9FD] hover:bg-[#97D7FF]/20 dark:border-[#97D7FF]/20 dark:bg-[#051F2E]"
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
                              "mt-1 flex items-center justify-end gap-1 text-[10px]",
                              isMine ? "text-[#97D7FF]" : "text-slate-400"
                            )}
                          >
                            {msg.optimistic ? <Clock className="h-2.5 w-2.5" /> : null}
                            <span>{formatClock(msg.createdAt)}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {/* Instagram Web Pill Composer */}
              <form
                onSubmit={handleSendText}
                className="border-t border-[#4D8DBA]/18 bg-white/95 px-3 py-2.5 dark:border-[#97D7FF]/12 dark:bg-[#051F2E]/95"
              >
                <div className="flex items-center gap-2 rounded-full border border-[#4D8DBA]/35 bg-[#F4F9FD] px-2.5 py-1.5 dark:border-[#97D7FF]/25 dark:bg-[#03141E]">
                  {canSendPdf && (
                    <>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="application/pdf"
                        className="hidden"
                        onChange={handleUploadPdf}
                      />
                      <button
                        type="button"
                        disabled={uploadingPdf}
                        onClick={() => fileInputRef.current?.click()}
                        title="PDF Materyali Gönder"
                        aria-label="PDF Materyali Gönder"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#086288] transition hover:bg-[#97D7FF]/30 dark:text-[#97D7FF] dark:hover:bg-[#086288]/50"
                      >
                        {uploadingPdf ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Paperclip className="h-4 w-4" />
                        )}
                      </button>
                    </>
                  )}

                  <input
                    type="text"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder={
                      isStaff ? "Mesaj yaz veya PDF ekle..." : "Mesaj yaz..."
                    }
                    className="h-9 flex-1 bg-transparent px-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
                  />

                  <button
                    type="submit"
                    disabled={!text.trim()}
                    aria-label="Gönder"
                    className={cn(
                      "inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-3.5 text-xs font-extrabold transition",
                      text.trim()
                        ? "bg-[#086288] text-[#FFEFC4] hover:bg-[#064E6D] dark:bg-[#4D8DBA] dark:text-white"
                        : "text-slate-400 opacity-50"
                    )}
                  >
                    <span>Gönder</span>
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </div>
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
                          ? "border-[#086288] bg-[#97D7FF]/25 dark:border-[#97D7FF] dark:bg-[#086288]/50"
                          : "border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-[#072B40]"
                      )}
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FFEFC4] text-[#086288]">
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
                        <p className="truncate text-xs text-slate-500 dark:text-[#97D7FF]/80">
                          {evt.delivery === "GOOGLE_MEET"
                            ? "Canlı Ders (Meet / Zoom)"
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
