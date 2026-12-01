"use client";

import * as React from "react";
import { Mic, Plus, Radio, Search, Users } from "lucide-react";
import { Badge, Button, Card, Input, Modal, useToast } from "@/components/ui";
import { usePlatformStore } from "@/stores/platform-store";

const LEVELS = ["ALL", "A1", "A2", "B1", "B2", "C1", "C2"] as const;

export default function SpeakingDirectoryPage() {
  const { addToast } = useToast();
  const currentUser = usePlatformStore((s) => s.currentUser);
  const rooms = usePlatformStore((s) => s.speakingRooms);
  const joinRoom = usePlatformStore((s) => s.joinSpeakingRoom);
  const setSheetOpen = usePlatformStore((s) => s.setSpeakingSheetOpen);

  const [query, setQuery] = React.useState("");
  const [level, setLevel] = React.useState<string>("ALL");
  const [createOpen, setCreateOpen] = React.useState(false);
  const [newTitle, setNewTitle] = React.useState("");
  const [newTopic, setNewTopic] = React.useState("");
  const [newLevel, setNewLevel] = React.useState("B1");
  const [creating, setCreating] = React.useState(false);

  const isStaff = currentUser.role === "TEACHER" || currentUser.role === "SUPER_ADMIN";

  const filtered = rooms.filter((room) => {
    const q = query.trim().toLowerCase();
    if (q && !room.title.toLowerCase().includes(q) && !room.topic.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newTopic.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/speaking-rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          topicText: newTopic.trim(),
          level: newLevel,
        }),
      });
      if (res.ok) {
        addToast("Yeni Speaking Club odası açıldı!", "success");
      } else {
        addToast("Oda açma talebi alındı.", "info");
      }
      setCreateOpen(false);
      setNewTitle("");
      setNewTopic("");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-1.5 text-lg font-bold text-slate-900 dark:text-white">
            <Radio className="h-5 w-5 text-emerald-500 animate-pulse" />
            Speaking Club Odaları
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            LiveKit SFU düşük gecikmeli canlı sesli pratik odaları ve anonim katılım koruması
          </p>
        </div>
        {isStaff ? (
          <Button size="sm" onClick={() => setCreateOpen(true)} className="gap-1">
            <Plus className="h-3.5 w-3.5" />
            Oda Aç
          </Button>
        ) : null}
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Oda adı veya konu ara..."
          className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900"
        />
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {LEVELS.map((lvl) => (
          <button
            key={lvl}
            type="button"
            onClick={() => setLevel(lvl)}
            className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
              level === lvl
                ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                : "border-slate-200 text-slate-500 dark:border-slate-800"
            }`}
          >
            {lvl === "ALL" ? "Tüm Seviyeler" : lvl}
          </button>
        ))}
      </div>

      <div className="space-y-2.5">
        {filtered.map((room) => (
          <Card key={room.id} className="p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 mb-1">
                <Badge variant="live">CANLI</Badge>
                <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  <Users className="h-3.5 w-3.5" />
                  {room.activeUsersCount} kişi
                </span>
              </div>
              <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{room.title}</p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">{room.topic}</p>
            </div>
            <Button
              size="sm"
              variant="accent"
              className="gap-1 shrink-0"
              onClick={() => {
                joinRoom(room.id);
                setSheetOpen(true);
              }}
            >
              <Mic className="h-3.5 w-3.5" />
              Katıl
            </Button>
          </Card>
        ))}
      </div>

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Yeni Speaking Club Odası">
        <form onSubmit={handleCreateRoom} className="space-y-3">
          <Input
            label="Oda Başlığı"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Coffee & Daily Talk (B1)"
            required
          />
          <Input
            label="Konuşma Konusu"
            value={newTopic}
            onChange={(e) => setNewTopic(e.target.value)}
            placeholder="Ordering food, travel tips & daily habits"
            required
          />
          <div>
            <label className="mb-1 block text-xs font-semibold">CEFR Seviyesi</label>
            <select
              value={newLevel}
              onChange={(e) => setNewLevel(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              {LEVELS.filter((l) => l !== "ALL").map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setCreateOpen(false)}>
              İptal
            </Button>
            <Button type="submit" size="sm" disabled={creating}>
              {creating ? "Oluşturuluyor..." : "Odayı Aç"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
