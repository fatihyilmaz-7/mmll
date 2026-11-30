"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { MessageDTO, MessagePageDTO } from "@/lib/messages/types";

const PAGE_SIZE = 50;

interface UseConversationMessagesResult {
  messages: MessageDTO[];
  loading: boolean;
  loadingOlder: boolean;
  sending: boolean;
  error: string | null;
  hasMore: boolean;
  connected: boolean;
  loadOlder: () => Promise<void>;
  reload: () => Promise<void>;
  send: (body: string) => Promise<boolean>;
  edit: (messageId: string, body: string) => Promise<boolean>;
  remove: (messageId: string) => Promise<boolean>;
  markRead: (messageId: string) => Promise<void>;
}

function upsertMessage(list: MessageDTO[], incoming: MessageDTO): MessageDTO[] {
  const index = list.findIndex((item) => item.id === incoming.id);
  if (index === -1) {
    return [...list, incoming].sort((a, b) => a.created_at.localeCompare(b.created_at));
  }
  const next = [...list];
  next[index] = { ...next[index], ...incoming, sender_name: incoming.sender_name ?? next[index].sender_name };
  return next;
}

/**
 * Konuşma mesajlarını API + Supabase Realtime ile birleştirir.
 * - İlk yükleme ve "daha eski" sayfalama REST üzerinden.
 * - Yeni mesaj / düzenleme / silme olayları `postgres_changes` kanalından.
 */
export function useConversationMessages(
  conversationId: string | null
): UseConversationMessagesResult {
  const [messages, setMessages] = useState<MessageDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [connected, setConnected] = useState(false);
  const cursorRef = useRef<string | null>(null);

  const reload = useCallback(async () => {
    if (!conversationId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/conversations/${conversationId}/messages?limit=${PAGE_SIZE}`);
      const data = (await res.json()) as MessagePageDTO & { error?: string };
      if (!res.ok) {
        setError(data.error || "Mesajlar yüklenemedi.");
        return;
      }
      setMessages(data.messages || []);
      setHasMore(Boolean(data.has_more));
      cursorRef.current = data.next_cursor;
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setLoading(false);
    }
  }, [conversationId]);

  useEffect(() => {
    setMessages([]);
    setHasMore(false);
    cursorRef.current = null;
    reload();
  }, [reload]);

  useEffect(() => {
    if (!conversationId) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`conversation:${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const row = payload.new as unknown as MessageDTO;
          setMessages((prev) => upsertMessage(prev, { ...row, sender_name: row.sender_name ?? null }));
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const row = payload.new as unknown as MessageDTO;
          setMessages((prev) =>
            upsertMessage(prev, { ...row, sender_name: row.sender_name ?? null })
          );
        }
      )
      .subscribe((status) => {
        setConnected(status === "SUBSCRIBED");
      });

    return () => {
      setConnected(false);
      void supabase.removeChannel(channel);
    };
  }, [conversationId]);

  const loadOlder = useCallback(async () => {
    if (!conversationId || !cursorRef.current || loadingOlder) return;
    setLoadingOlder(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        before: cursorRef.current,
      });
      const res = await fetch(`/api/conversations/${conversationId}/messages?${params.toString()}`);
      const data = (await res.json()) as MessagePageDTO & { error?: string };
      if (!res.ok) {
        setError(data.error || "Daha eski mesajlar yüklenemedi.");
        return;
      }
      setMessages((prev) => {
        const merged = [...(data.messages || []), ...prev];
        const unique = new Map<string, MessageDTO>();
        merged.forEach((message) => unique.set(message.id, message));
        return Array.from(unique.values()).sort((a, b) => a.created_at.localeCompare(b.created_at));
      });
      setHasMore(Boolean(data.has_more));
      cursorRef.current = data.next_cursor;
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setLoadingOlder(false);
    }
  }, [conversationId, loadingOlder]);

  const send = useCallback(
    async (body: string) => {
      if (!conversationId) return false;
      setSending(true);
      setError(null);
      try {
        const res = await fetch(`/api/conversations/${conversationId}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Mesaj gönderilemedi.");
          return false;
        }
        setMessages((prev) => upsertMessage(prev, data.message as MessageDTO));
        return true;
      } catch {
        setError("Sunucuya bağlanılamadı.");
        return false;
      } finally {
        setSending(false);
      }
    },
    [conversationId]
  );

  const edit = useCallback(async (messageId: string, body: string) => {
    setError(null);
    try {
      const res = await fetch(`/api/messages/${messageId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Mesaj düzenlenemedi.");
        return false;
      }
      setMessages((prev) => upsertMessage(prev, data.message as MessageDTO));
      return true;
    } catch {
      setError("Sunucuya bağlanılamadı.");
      return false;
    }
  }, []);

  const remove = useCallback(async (messageId: string) => {
    setError(null);
    try {
      const res = await fetch(`/api/messages/${messageId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Mesaj silinemedi.");
        return false;
      }
      setMessages((prev) => upsertMessage(prev, data.message as MessageDTO));
      return true;
    } catch {
      setError("Sunucuya bağlanılamadı.");
      return false;
    }
  }, []);

  const markRead = useCallback(
    async (messageId: string) => {
      if (!conversationId) return;
      try {
        await fetch(`/api/conversations/${conversationId}/read`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messageId }),
        });
      } catch {
        // Okuma imi kritik değil; sessizce yoksay.
      }
    },
    [conversationId]
  );

  return {
    messages,
    loading,
    loadingOlder,
    sending,
    error,
    hasMore,
    connected,
    loadOlder,
    reload,
    send,
    edit,
    remove,
    markRead,
  };
}
