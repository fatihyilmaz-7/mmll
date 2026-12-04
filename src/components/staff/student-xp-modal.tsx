"use client";

import * as React from "react";
import { ArrowUpRight, Loader2, Sparkles, Trophy } from "lucide-react";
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
  const [note, setNote] = React.useState<string>("");
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (target) {
      setCustomAmount("2500");
      setNote("");
    }
  }, [target]);

  if (!target) return null;

  const progress = getRankProgress(target.xpPoints);
  const higherTiers = RANK_TIERS.filter((tier) => target.xpPoints < tier.minXp);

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
        `${target.name} hesabına +${formatXp(cleanAmount)} XP eklendi (Yeni Seviye: ${json.afterLevel}. ${json.afterRankName}).`,
        "success"
      );
      await onSuccess();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleLevelUp = async (targetLevel?: number) => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/platform/xp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "level_up",
          targetUserId: target.id,
          ...(targetLevel ? { targetLevel } : {}),
          note,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        addToast(json.error || "Seviye yükseltilemedi.", "error");
        return;
      }
      addToast(
        `${target.name} seviye atladı: ${json.afterLevel}. ${json.afterRankName} (${formatXp(json.newXp)} XP)!`,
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
      title={`${target.name} — Ek Puan & Seviye Yönetimi`}
      description="Öğrenciye ek XP verebilir veya doğrudan üst rütbeye seviye atlatabilirsiniz."
    >
      <div className="space-y-5">
        {/* Student Live Rank Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#4D8DBA]/25 bg-[#F4F9FD] p-3.5 dark:border-[#97D7FF]/15 dark:bg-[#03141E]">
          <div className="flex items-center gap-3">
            <RankCrestSvg rank={progress.current} size={36} />
            <div>
              <p className="text-sm font-black text-slate-900 dark:text-white">
                Seviye {progress.current.level} · {progress.current.name}
              </p>
              <p className="text-xs text-[#4D8DBA] dark:text-[#97D7FF]">
                {progress.next
                  ? `Sonraki: ${progress.next.name} (${formatXp(progress.xpToNext)} XP kaldı)`
                  : "Maksimum Rütbe: Efsane!"}
              </p>
            </div>
          </div>
          <span className="tabular-nums rounded-full bg-[#FFEFC4] px-3 py-1 text-xs font-black text-[#086288]">
            {formatXp(target.xpPoints)} XP
          </span>
        </div>

        {/* Optional Note */}
        <div>
          <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200">
            Ödül / Seviye Notu (İsteğe Bağlı)
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Örn: Speaking Club aktif katılım bonusu"
            className="h-10 w-full rounded-xl border border-[#4D8DBA]/30 bg-white px-3 text-xs text-slate-900 dark:border-[#97D7FF]/20 dark:bg-[#051F2E] dark:text-white"
          />
        </div>

        {/* Section A: Quick & Custom XP */}
        <div className="space-y-2.5">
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
              XP Ver
            </Button>
          </div>
        </div>

        {/* Section B: Direct Level Up */}
        <div className="space-y-2.5 border-t border-[#4D8DBA]/20 pt-4 dark:border-[#97D7FF]/15">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#086288] dark:text-[#FFEFC4]">
              <Trophy className="h-3.5 w-3.5" />
              Doğrudan Seviye Atlat
            </p>
            {progress.next ? (
              <Button
                type="button"
                size="sm"
                variant="primary"
                disabled={submitting}
                onClick={() => void handleLevelUp(progress.next?.level)}
                className="gap-1"
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
                Sonraki Seviye ({progress.next.level}. {progress.next.shortName})
              </Button>
            ) : null}
          </div>

          {higherTiers.length === 0 ? (
            <p className="rounded-xl bg-[#FFEFC4]/50 p-3 text-center text-xs font-semibold text-[#086288] dark:bg-[#FFEFC4]/10 dark:text-[#FFEFC4]">
              Öğrenci zaten maksimum seviye olan Efsane (10. Seviye) rütbesindedir.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {higherTiers.map((tier) => (
                <button
                  key={tier.level}
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleLevelUp(tier.level)}
                  className={cn(
                    "flex items-center gap-2 rounded-xl border border-[#4D8DBA]/25 bg-white p-2 text-left transition hover:border-[#086288] hover:bg-[#FFEFC4]/40 disabled:opacity-50 dark:border-[#97D7FF]/15 dark:bg-[#051F2E] dark:hover:bg-[#086288]/40"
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
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
