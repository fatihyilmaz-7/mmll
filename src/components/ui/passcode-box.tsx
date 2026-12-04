"use client";

import * as React from "react";
import { Check, Copy, KeyRound } from "lucide-react";
import { useToast } from "./toast";

export function detectMeetingProvider(url: string): string {
  const lower = url.toLowerCase();
  if (lower.includes("meet.google.com")) return "Google Meet";
  if (lower.includes("zoom.us") || lower.includes("zoom.com")) return "Zoom";
  if (lower.includes("teams.microsoft.com") || lower.includes("teams.live.com")) {
    return "Microsoft Teams";
  }
  if (lower.includes("jit.si")) return "Jitsi Meet";
  return "Canlı Ders Linki";
}

export function PasscodeCopyBox({
  passcode,
  label = "Oda şifresi / katılım kodu",
}: {
  passcode: string;
  label?: string;
}) {
  const { addToast } = useToast();
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(passcode);
      setCopied(true);
      addToast("Şifre panoya kopyalandı.", "success");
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
        {label}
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
