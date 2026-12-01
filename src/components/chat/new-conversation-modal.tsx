"use client";

import * as React from "react";
import { Plus, Users, UserPlus, Loader2 } from "lucide-react";
import { Button, Input, Modal } from "@/components/ui";
import { useI18n } from "@/lib/i18n";

interface NewConversationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (conversationId: string) => void;
}

export function NewConversationModal({ isOpen, onClose, onCreated }: NewConversationModalProps) {
  const { t } = useI18n();
  const [mode, setMode] = React.useState<"DM" | "GROUP">("DM");
  const [title, setTitle] = React.useState("");
  const [participantIdsText, setParticipantIdsText] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const participantIds = participantIdsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (participantIds.length === 0) {
      setError(t("chat.emptyList"));
      return;
    }

    setLoading(true);
    try {
      const payload =
        mode === "DM"
          ? { type: "DM", participantIds: [participantIds[0]] }
          : { type: "GROUP", title: title.trim() || "Study Group", participantIds };

      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Konuşma oluşturulamadı.");
        return;
      }

      const id = data.conversation?.id || data.id;
      setTitle("");
      setParticipantIdsText("");
      if (id) onCreated(id);
      onClose();
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={mode === "DM" ? "Yeni Birebir Mesaj" : "Yeni Grup Konuşması"}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setMode("DM")}
            className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              mode === "DM"
                ? "border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300"
                : "border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300"
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            Birebir (DM)
          </button>
          <button
            type="button"
            onClick={() => setMode("GROUP")}
            className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              mode === "GROUP"
                ? "border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300"
                : "border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Grup Sohbeti
          </button>
        </div>

        {mode === "GROUP" ? (
          <Input
            label="Grup Adı"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="B1 Speaking Çalışma Grubu"
            required
          />
        ) : null}

        <Input
          label={mode === "DM" ? "Kullanıcı ID (UUID)" : "Katılımcı ID'leri (virgülle ayırın)"}
          value={participantIdsText}
          onChange={(e) => setParticipantIdsText(e.target.value)}
          placeholder="00000000-0000-0000-0000-000000000000"
          required
        />

        {error ? <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p> : null}

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" size="sm" disabled={loading} className="gap-1">
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            Oluştur
          </Button>
        </div>
      </form>
    </Modal>
  );
}
