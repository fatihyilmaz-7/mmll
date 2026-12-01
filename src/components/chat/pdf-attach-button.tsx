"use client";

import * as React from "react";
import { Paperclip, Loader2 } from "lucide-react";
import { Button, useToast } from "@/components/ui";
import { useI18n } from "@/lib/i18n";

interface PdfAttachButtonProps {
  conversationId: string;
  onUploaded?: () => void;
  disabled?: boolean;
}

export function PdfAttachButton({ conversationId, onUploaded, disabled }: PdfAttachButtonProps) {
  const { t } = useI18n();
  const { addToast } = useToast();
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = React.useState(false);

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      addToast("Yalnızca PDF dosyaları yüklenebilir.", "error");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      addToast("PDF dosyası 20 MB sınırını aşamaz.", "error");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const uploadRes = await fetch("/api/files", {
        method: "POST",
        body: formData,
      });
      const uploadData = await uploadRes.json().catch(() => ({}));
      if (!uploadRes.ok) {
        addToast(uploadData.error || "PDF yüklenemedi.", "error");
        return;
      }

      const fileId = uploadData.file?.id || uploadData.id;
      if (fileId) {
        await fetch(`/api/conversations/${conversationId}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "PDF",
            body: file.name,
            fileId,
          }),
        });
      }

      addToast(t("chat.pdfSent"), "success", file.name);
      onUploaded?.();
    } catch {
      addToast("PDF gönderimi sırasında hata oluştu.", "error");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => void handleFileChange(e.target.files?.[0] ?? null)}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={disabled || uploading}
        onClick={() => inputRef.current?.click()}
        title={t("chat.attachPdf")}
        aria-label={t("chat.attachPdf")}
      >
        {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
      </Button>
    </>
  );
}
