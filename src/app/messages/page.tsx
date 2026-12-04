"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCheck,
  Edit3,
  FileText,
  FolderOpen,
  MessageSquarePlus,
  Search,
  Send,
  Trash2,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import { Avatar, Badge, Button, Card } from "@/components/ui";
import { useConversationMessages } from "@/lib/realtime/use-conversation-messages";
import { NewConversationModal } from "@/components/chat/new-conversation-modal";
import { PdfAttachButton } from "@/components/chat/pdf-attach-button";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface ConversationSummary {
  id: string;
  type: "DM" | "GROUP" | "CLASS" | "EVENT";
  title: string | null;
  ref_id: string | null;
  updated_at: string;
  unread_count?: number;
  last_message?: { body: string | null; created_at: string } | null;
}

export default function MessagesPage() {
  const { t } = useI18n();
  const [conversations, setConversations] = React.useState<ConversationSummary[]>([]);
  const [loadingList, setLoadingList] = React.useState(true);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [filterType, setFilterType] = React.useState<"ALL" | "DM" | "GROUP" | "CLASS">("ALL");
  const [search, setSearch] = React.useState("");
  const [draft, setDraft] = React.useState("");
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editDraft, setEditDraft] = React.useState("");
  const [newModalOpen, setNewModalOpen] = React.useState(false);

  const loadConversations = React.useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await fetch("/api/conversations");
      if (res.ok) {
        const data = await res.json();
        setConversations(data.conversations || []);
      }
    } finally {
      setLoadingList(false);
    }
  }, []);

  React.useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  const {
    messages,
    loading: loadingMessages,
    loadingOlder,
    sending,
    hasMore,
    connected,
    loadOlder,
    reload,
    send,
    edit,
    remove,
    markRead,
  } = useConversationMessages(selectedId);

  React.useEffect(() => {
    if (selectedId && messages.length > 0) {
      const latest = messages[messages.length - 1];
      if (latest) void markRead(latest.id);
    }
  }, [selectedId, messages, markRead]);

  const filtered = conversations.filter((conv) => {
    if (filterType !== "ALL" && conv.type !== filterType) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (conv.title || conv.type).toLowerCase().includes(q);
    }
    return true;
  });

  const activeConv = conversations.find((c) => c.id === selectedId) || null;

  const handleSend = async () => {
    if (!draft.trim() || sending) return;
    const ok = await send(draft.trim());
    if (ok) {
      setDraft("");
      void loadConversations();
    }
  };

  const handleSaveEdit = async () => {
    if (!editingId || !editDraft.trim()) return;
    const ok = await edit(editingId, editDraft.trim());
    if (ok) {
      setEditingId(null);
      setEditDraft("");
    }
  };

  const openSignedPdf = async (fileId: string) => {
    const res = await fetch(`/api/files/${fileId}/url`);
    if (res.ok) {
      const data = await res.json();
      if (data.url) window.open(data.url, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">{t("chat.title")}</h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Canlı Supabase Realtime mesajlaşma ve güvenli PDF paylaşımı
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Link href="/files">
            <Button variant="outline" size="sm" className="gap-1">
              <FolderOpen className="h-3.5 w-3.5" />
              PDF
            </Button>
          </Link>
          <Button size="sm" className="gap-1" onClick={() => setNewModalOpen(true)}>
            <MessageSquarePlus className="h-3.5 w-3.5" />
            Yeni
          </Button>
        </div>
      </div>

      {activeConv ? (
        <div className="flex min-h-[65vh] flex-col overflow-hidden rounded-2xl border border-[#4D8DBA]/25 bg-white dark:border-[#97D7FF]/18 dark:bg-[#051F2E]">
          <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-2.5 dark:border-slate-800">
            <Button variant="ghost" size="icon" onClick={() => setSelectedId(null)} aria-label={t("common.back")}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <Avatar fallback={activeConv.title || activeConv.type} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                {activeConv.title || `${activeConv.type} Kanalı`}
              </p>
              <p className="flex items-center gap-1 text-[10px] text-slate-500">
                {connected ? (
                  <>
                    <Wifi className="h-3 w-3 text-emerald-500" /> Canlı bağlantı aktif
                  </>
                ) : (
                  <>
                    <WifiOff className="h-3 w-3 text-slate-400" /> Senkronize ediliyor
                  </>
                )}
              </p>
            </div>
            <Badge variant="outline">{activeConv.type}</Badge>
          </div>

          <div className="max-h-[52vh] flex-1 space-y-2 overflow-y-auto bg-[#F4F9FD] p-3 dark:bg-[#03141E]">
            {hasMore ? (
              <div className="text-center">
                <Button variant="ghost" size="sm" onClick={() => void loadOlder()} disabled={loadingOlder}>
                  {loadingOlder ? "Yükleniyor..." : "Daha eski mesajları yükle"}
                </Button>
              </div>
            ) : null}

            {loadingMessages ? (
              <p className="py-10 text-center text-xs text-slate-400">Mesajlar yükleniyor...</p>
            ) : messages.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-400">{t("chat.emptyThread")}</p>
            ) : (
              messages.map((msg) => (
                <div key={msg.id} className="group flex flex-col gap-1 rounded-xl border border-slate-200/70 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold text-primary-600 dark:text-primary-400">
                      {msg.sender_name || "Katılımcı"}
                    </span>
                    <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100">
                      <span className="text-[9px] text-slate-400">
                        {new Date(msg.created_at).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}
                      </span>
                      {!msg.deleted_at ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(msg.id);
                              setEditDraft(msg.body || "");
                            }}
                            aria-label="Düzenle"
                            className="p-0.5 text-slate-400 hover:text-primary-600"
                          >
                            <Edit3 className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void remove(msg.id)}
                            aria-label="Sil"
                            className="p-0.5 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </>
                      ) : null}
                    </div>
                  </div>

                  {msg.deleted_at ? (
                    <p className="text-[11px] italic text-slate-400">Bu mesaj silindi.</p>
                  ) : editingId === msg.id ? (
                    <div className="flex gap-1.5">
                      <input
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        className="flex-1 rounded-lg border border-slate-300 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                      />
                      <Button size="sm" onClick={() => void handleSaveEdit()}>
                        Kaydet
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                        İptal
                      </Button>
                    </div>
                  ) : (
                    <>
                      {msg.body ? <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap">{msg.body}</p> : null}
                      {msg.file_id ? (
                        <button
                          type="button"
                          onClick={() => void openSignedPdf(msg.file_id!)}
                          className="mt-1 inline-flex items-center gap-1.5 self-start rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Güvenli PDF İndir (60sn URL)
                        </button>
                      ) : null}
                      {msg.edited_at ? (
                        <span className="text-[9px] text-slate-400 flex items-center gap-0.5">
                          <CheckCheck className="h-2.5 w-2.5" /> düzenlendi
                        </span>
                      ) : null}
                    </>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="flex items-center gap-1.5 border-t border-slate-200 p-2.5 dark:border-slate-800">
            <PdfAttachButton conversationId={activeConv.id} onUploaded={() => void reload()} />
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
              placeholder={t("chat.typePlaceholder")}
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-primary-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <Button size="icon" onClick={() => void handleSend()} disabled={!draft.trim() || sending} aria-label={t("chat.send")}>
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Konuşma ara..."
              className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900"
            />
          </div>

          <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {(["ALL", "DM", "GROUP", "CLASS"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilterType(tab)}
                className={cn(
                  "rounded-lg py-1.5 text-[11px] font-semibold transition",
                  filterType === tab
                    ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white"
                    : "text-slate-500"
                )}
              >
                {tab === "ALL" ? "Tümü" : tab === "DM" ? "Birebir" : tab === "GROUP" ? "Gruplar" : "Sınıflar"}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {loadingList ? (
              <Card className="p-6 text-center text-xs text-slate-400">Konuşmalar yükleniyor...</Card>
            ) : filtered.length === 0 ? (
              <Card className="border-dashed p-6 text-center space-y-2">
                <Users className="mx-auto h-7 w-7 text-slate-300" />
                <p className="text-xs text-slate-500">{t("chat.emptyList")}</p>
                <div className="flex justify-center gap-2">
                  <Button size="sm" onClick={() => setNewModalOpen(true)}>
                    Yeni Konuşma Başlat
                  </Button>
                  <Link href="/contact">
                    <Button size="sm" variant="outline">
                      Demo İletişim Ekranı
                    </Button>
                  </Link>
                </div>
              </Card>
            ) : (
              filtered.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setSelectedId(conv.id)}
                  className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left transition hover:border-primary-300 dark:border-slate-800 dark:bg-slate-900"
                >
                  <Avatar fallback={conv.title || conv.type} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {conv.title || `${conv.type} Konuşması`}
                      </p>
                      <Badge variant="outline">{conv.type}</Badge>
                    </div>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {conv.last_message?.body || "Henüz mesaj yok"}
                    </p>
                  </div>
                  {conv.unread_count && conv.unread_count > 0 ? (
                    <Badge variant="live">{conv.unread_count}</Badge>
                  ) : null}
                </button>
              ))
            )}
          </div>
        </div>
      )}

      <NewConversationModal
        isOpen={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        onCreated={(id) => {
          void loadConversations();
          setSelectedId(id);
        }}
      />
    </div>
  );
}
