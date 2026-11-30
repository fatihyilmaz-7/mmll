import { createHash, randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { ForbiddenError } from "@/lib/auth/rbac";
import { assertTeacherPermission } from "@/lib/permissions/service";
import type { ScopeContext } from "@/lib/auth/scope";
import type { AvScanStatus, FileKind } from "@/types/database.types";
import {
  DOCUMENTS_BUCKET,
  MAX_PDF_SIZE_BYTES,
  PDF_MIME,
  SIGNED_URL_TTL_SECONDS,
} from "@/lib/files/constants";
import type { FileDTO, FileDownloadDTO } from "@/lib/files/types";

export class FileNotFoundError extends Error {
  constructor(message = "Dosya bulunamadı.") {
    super(message);
    this.name = "FileNotFoundError";
  }
}

interface FileRow {
  id: string;
  owner_id: string | null;
  kind: FileKind;
  storage_key: string;
  mime: string;
  size: number;
  sha256: string | null;
  av_scan_status: AvScanStatus;
  created_at: string;
}

const FILE_COLUMNS =
  "id, owner_id, kind, storage_key, mime, size, sha256, av_scan_status, created_at";

function toFileDTO(row: FileRow): FileDTO {
  return {
    ...row,
    file_name: row.storage_key.split("/").pop() || row.storage_key,
  };
}

/**
 * PDF yükler (öğretmen/yönetici, `can_send_pdf` izni gerekir).
 * Doğrulamalar: MIME + uzantı, boyut (10 MB) ve %PDF- sihirli baytı.
 */
export async function uploadPdf(
  actor: ScopeContext,
  input: { buffer: Buffer; fileName: string; mime: string }
): Promise<FileDTO> {
  await assertTeacherPermission(
    actor,
    "can_send_pdf",
    "PDF yükleme izniniz profilinizde kapalıdır."
  );

  const { buffer, fileName, mime } = input;
  const hasPdfExtension = fileName.toLowerCase().endsWith(".pdf");

  if (!hasPdfExtension && mime !== PDF_MIME) {
    throw new Error("Yalnızca PDF dosyaları yüklenebilir.");
  }
  if (buffer.length === 0) {
    throw new Error("Dosya boş olamaz.");
  }
  if (buffer.length > MAX_PDF_SIZE_BYTES) {
    throw new Error("PDF boyutu en fazla 10 MB olabilir.");
  }
  if (buffer.subarray(0, 5).toString("latin1") !== "%PDF-") {
    throw new Error("Dosya geçerli bir PDF değil (bozuk veya farklı format).");
  }

  const admin = createAdminClient() as any;
  const storageKey = `pdfs/${actor.userId}/${randomUUID()}.pdf`;
  const sha256 = createHash("sha256").update(buffer).digest("hex");

  const { error: uploadError } = await admin.storage
    .from(DOCUMENTS_BUCKET)
    .upload(storageKey, buffer, {
      contentType: PDF_MIME,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Dosya yüklenemedi: ${uploadError.message}`);
  }

  const { data: created, error } = await admin
    .from("files")
    .insert({
      owner_id: actor.userId,
      kind: "PDF",
      storage_key: storageKey,
      mime: PDF_MIME,
      size: buffer.length,
      sha256,
      av_scan_status: "pending",
    })
    .select(FILE_COLUMNS)
    .single();

  if (error || !created) {
    await admin.storage.from(DOCUMENTS_BUCKET).remove([storageKey]);
    throw new Error(`Dosya kaydı oluşturulamadı: ${error?.message ?? "bilinmeyen hata"}`);
  }

  return toFileDTO(created as FileRow);
}

async function getFileOrThrow(fileId: string): Promise<FileRow> {
  const admin = createAdminClient() as any;
  const { data, error } = await admin
    .from("files")
    .select(FILE_COLUMNS)
    .eq("id", fileId)
    .maybeSingle();

  if (error) {
    throw new Error(`Dosya getirilemedi: ${error.message}`);
  }
  if (!data) {
    throw new FileNotFoundError();
  }
  return data as FileRow;
}

/**
 * İndirme yetkisi: sahip, SUPER_ADMIN veya dosyanın paylaşıldığı konuşmanın üyesi.
 */
async function canDownloadFile(actor: ScopeContext, file: FileRow): Promise<boolean> {
  if (actor.roles.includes("SUPER_ADMIN") || file.owner_id === actor.userId) {
    return true;
  }

  const admin = createAdminClient() as any;
  const { data: messageRows } = await admin
    .from("messages")
    .select("conversation_id")
    .eq("file_id", file.id)
    .is("deleted_at", null);

  const conversationIds = Array.from(
    new Set((messageRows || []).map((row: { conversation_id: string }) => row.conversation_id))
  );
  if (conversationIds.length === 0) return false;

  const { data: membership } = await admin
    .from("conversation_members")
    .select("conversation_id")
    .in("conversation_id", conversationIds)
    .eq("user_id", actor.userId)
    .limit(1);

  return Boolean(membership && membership.length > 0);
}

/**
 * Kısa ömürlü imzalı indirme URL'si üretir.
 * `av_scan_status = infected` dosyalar engellenir.
 */
export async function getFileDownloadUrl(
  actor: ScopeContext,
  fileId: string
): Promise<FileDownloadDTO> {
  const file = await getFileOrThrow(fileId);

  if (file.av_scan_status === "infected") {
    throw new ForbiddenError("Bu dosya güvenlik taramasından geçemediği için indirilemez.");
  }

  const allowed = await canDownloadFile(actor, file);
  if (!allowed) {
    throw new ForbiddenError("Bu dosyayı indirme yetkiniz bulunmamaktadır.");
  }

  const admin = createAdminClient() as any;
  const { data, error } = await admin.storage
    .from(DOCUMENTS_BUCKET)
    .createSignedUrl(file.storage_key, SIGNED_URL_TTL_SECONDS);

  if (error || !data?.signedUrl) {
    throw new Error(`İndirme bağlantısı oluşturulamadı: ${error?.message ?? "bilinmeyen hata"}`);
  }

  return {
    url: data.signedUrl,
    expires_in: SIGNED_URL_TTL_SECONDS,
    file: toFileDTO(file),
  };
}

/**
 * Kullanıcının kendi yüklediği dosyalar (dosya yönetim ekranı).
 */
export async function listOwnFiles(actor: ScopeContext): Promise<FileDTO[]> {
  const admin = createAdminClient() as any;
  const { data, error } = await admin
    .from("files")
    .select(FILE_COLUMNS)
    .eq("owner_id", actor.userId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    throw new Error(`Dosyalar listelenemedi: ${error.message}`);
  }

  return ((data || []) as FileRow[]).map(toFileDTO);
}
