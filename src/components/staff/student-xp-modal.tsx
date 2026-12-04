"use client";

import * as React from "react";
import { ArrowUpRight, GraduationCap, Loader2, Sparkles, Trophy } from "lucide-react";
import { Button, Modal, useToast } from "@/components/ui";
import {
  RANK_TIERS,
  formatXp,
  getRankProgress,
} from "@/lib/ranks";
import { RankCrestSvg } from "@/components/profile/rank-system";
import { cn } from "@/lib/utils";

export interface XpTargetStudent {
  id: string;
  name: string;
  xpPoints: number;
  currentLevel?: string;
  targetLevel?: string;
}

const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
const PRESET_XP_AMOUNTS = [500, 1000, 2500, 5000, 10000, 25000] as const;

export function StudentXpModal({
  target,
  onClose,
  onSuccess,
}: {
  target: XpTargetStudent | null;
  onClose: () => void;
  onSuccess: () => Promise<void> | void;
}) {
  const { addToast } = useToast();
  const [customAmount, setCustomAmount] = React.useState<string>("2500");
  const [cefrCurrent, setCefrCurrent] = React.useState<string>("A2");
  const [cefrTarget, setCefrTarget] = React.useState<string>("B1");
  const [note, setNote] = React.useState<string>("");
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (target) {
      setCustomAmount("2500");
      setCefrCurrent(target.currentLevel || "A2");
      setCefrTarget(target.targetLevel || "B1");
      setNote("");
    }
  }, [target]);

  if (!target) return null;

  const progress = getRankProgress(target.xpPoints);

  const handleSetCefr = async () => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/platform/xp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set_cefr_level",
          targetUserId: target.id,
          currentLevel: cefrCurrent,
          targetLevel: cefrTarget,
          note,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        addToast(json.error || "Dil seviyesi kaydedilemedi.", "error");
        return;
      }
      addToast(
        `${target.name} CEFR dil seviyesi ${cefrCurrent} → ${cefrTarget} olarak belirlendi.`,
        "success"
      );
      await onSuccess();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetRankTier = async (rankLevel: number) => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/platform/xp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set_rank_level",
          targetUserId: target.id,
          rankLevel,
          note,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        addToast(json.error || "Rütbe seviyesi ayarlanamadı.", "error");
        return;
      }
      addToast(
        `${target.name} rütbesi ${json.afterLevel}. ${json.afterRankName} (${formatXp(json.newXp)} XP) olarak belirlendi.`,
        "success"
      );
      await onSuccess();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleAwardXp = async (amount: number) => {
    const cleanAmount = Math.floor(Number(amount));
    if (!Number.isFinite(cleanAmount) || cleanAmount < 1) {
      addToast("Lütfen geçerli bir XP miktarı girin.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/platform/xp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "award_xp",
          targetUserId: target.id,
          amount: cleanAmount,
          note,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        addToast(json.error || "XP eklenemedi.", "error");
        return;
      }
      addToast(
        `${target.name} hesabına +${formatXp(cleanAmount)} XP eklendi (Yeni Rütbe: ${json.afterLevel}. ${json.afterRankName}).`,
        "success"
      );
      await onSuccess();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(target)}
      onClose={onClose}
      title={`${target.name} — Seviye, Rütbe & Ek Puan Belirle`}
      description="Öğrencinin CEFR dil seviyesini (A1–C2), 10'lu rütbe seviyesini ve ek XP puanını doğrudan belirleyebilirsiniz."
    >
      <div className="max-h-[75vh] space-y-5 overflow-y-auto pr-1">
        {/* Student Live Status */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#4D8DBA]/25 bg-[#F4F9FD] p-3.5 dark:border-[#97D7FF]/15 dark:bg-[#03141E]">
          <div className="flex items-center gap-3">
            <RankCrestSvg rank={progress.current} size={36} />
            <div>
              <p className="text-sm font-black text-slate-900 dark:text-white">
                Seviye {progress.current.level} · {progress.current.name}
              </p>
              <p className="text-xs text-[#4D8DBA] dark:text-[#97D7FF]">
                CEFR: {target.currentLevel || "A2"} → {target.targetLevel || "B1"}
              </p>
            </div>
          </div>
          <span className="tabular-nums rounded-full bg-[#FFEFC4] px-3 py-1 text-xs font-black text-[#086288]">
            {formatXp(target.xpPoints)} XP
          </span>
        </div>

        {/* Optional Reason Note */}
        <div>
          <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200">
            Açıklama / Ödül Notu (İsteğe Bağlı)
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Örn: Speaking performansı ve dönem sonu değerlendirmesi"
            className="h-10 w-full rounded-xl border border-[#4D8DBA]/30 bg-white px-3 text-xs text-slate-900 dark:border-[#97D7FF]/20 dark:bg-[#051F2E] dark:text-white"
          />
        </div>

        {/* Section 1: CEFR Dil Seviyesi Belirleme */}
        <div className="space-y-2.5 rounded-2xl border border-[#4D8DBA]/20 bg-[#F4F9FD]/60 p-3.5 dark:border-[#97D7FF]/12 dark:bg-[#03141E]/60">
          <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#086288] dark:text-[#97D7FF]">
            <GraduationCap className="h-4 w-4" />
            CEFR Dil Seviyesi Belirle
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                Mevcut Seviye
              </label>
              <select
                value={cefrCurrent}
                onChange={(e) => setCefrCurrent(e.target.value)}
                className="h-9 w-full rounded-xl border border-[#4D8DBA]/30 bg-white px-2.5 text-xs font-bold text-slate-900 dark:border-[#97D7FF]/20 dark:bg-[#051F2E] dark:text-white"
              >
                {CEFR_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                Hedef Seviye
              </label>
              <select
                value={cefrTarget}
                onChange={(e) => setCefrTarget(e.target.value)}
                className="h-9 w-full rounded-xl border border-[#4D8DBA]/30 bg-white px-2.5 text-xs font-bold text-slate-900 dark:border-[#97D7FF]/20 dark:bg-[#051F2E] dark:text-white"
              >
                {CEFR_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant="primary"
            disabled={submitting}
            onClick={() => void handleSetCefr()}
            className="w-full"
          >
            CEFR Seviyesini Kaydet ({cefrCurrent} → {cefrTarget})
          </Button>
        </div>

        {/* Section 2: Direct 10-Level Rank Selection (1..10) */}
        <div className="space-y-2.5 border-t border-[#4D8DBA]/20 pt-3 dark:border-[#97D7FF]/15">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#086288] dark:text-[#FFEFC4]">
              <Trophy className="h-3.5 w-3.5" />
              Rütbe Seviyesini Doğrudan Belirle (1–10)
            </p>
            {progress.next ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={submitting}
                onClick={() => void handleSetRankTier(progress.next!.level)}
                className="h-7 gap-1 px-2 text-[11px]"
              >
                <ArrowUpRight className="h-3 w-3" />
                +1 Seviye Atlat ({progress.next.shortName})
              </Button>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {RANK_TIERS.map((tier) => {
              const isCurrent = progress.current.level === tier.level;
              return (
                <button
                  key={tier.level}
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSetRankTier(tier.level)}
                  className={cn(
                    "flex items-center gap-2 rounded-xl border p-2 text-left transition disabled:opacity-50",
                    isCurrent
                      ? "border-[#086288] bg-[#FFEFC4]/55 ring-2 ring-[#FFEFC4] dark:border-[#FFEFC4]/60 dark:bg-[#086288]"
                      : "border-[#4D8DBA]/25 bg-white hover:border-[#086288] hover:bg-[#97D7FF]/20 dark:border-[#97D7FF]/15 dark:bg-[#051F2E]"
                  )}
                >
                  <RankCrestSvg rank={tier} size={22} />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                      {tier.level}. {tier.shortName}
                    </p>
                    <p className="font-mono text-[10px] text-[#4D8DBA] dark:text-[#97D7FF]">
                      {formatXp(tier.minXp)} XP
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 3: Quick & Custom XP */}
        <div className="space-y-2.5 border-t border-[#4D8DBA]/20 pt-3 dark:border-[#97D7FF]/15">
          <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#086288] dark:text-[#97D7FF]">
            <Sparkles className="h-3.5 w-3.5" />
            Ek Puan (XP) Ekle
          </p>

          <div className="grid grid-cols-3 gap-2">
            {PRESET_XP_AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                disabled={submitting}
                onClick={() => void handleAwardXp(amt)}
                className="rounded-xl border border-[#4D8DBA]/25 bg-white px-2.5 py-2 text-xs font-extrabold text-[#086288] transition hover:border-[#086288] hover:bg-[#97D7FF]/25 disabled:opacity-50 dark:border-[#97D7FF]/20 dark:bg-[#051F2E] dark:text-[#FFEFC4]"
              >
                +{formatXp(amt)} XP
              </button>
            ))}
          </div>

          <div className="flex gap-2 pt-1">
            <input
              type="number"
              min={1}
              max={1000000}
              step={100}
              value={customAmount}
              onChange={(e) => setCustomAmount(e.target.value)}
              className="h-10 flex-1 rounded-xl border border-[#4D8DBA]/30 bg-white px-3 text-sm font-bold text-slate-900 dark:border-[#97D7FF]/20 dark:bg-[#051F2E] dark:text-white"
              placeholder="Özel XP (örn. 5000)"
            />
            <Button
              type="button"
              variant="primary"
              disabled={submitting}
              onClick={() => void handleAwardXp(Number(customAmount))}
              className="gap-1.5"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              XP Ekle
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
