import type { AvScanStatus, FileKind } from "@/types/database.types";

export interface FileDTO {
  id: string;
  owner_id: string | null;
  kind: FileKind;
  storage_key: string;
  mime: string;
  size: number;
  sha256: string | null;
  av_scan_status: AvScanStatus;
  created_at: string;
  /** Kayıt sırasında kullanılan özgün dosya adı (storage_key'den türetilir). */
  file_name: string;
}

export interface FileDownloadDTO {
  url: string;
  expires_in: number;
  file: FileDTO;
}
