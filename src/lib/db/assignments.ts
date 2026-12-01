import { createAdminClient } from "@/lib/supabase/admin";
import { ForbiddenError } from "@/lib/auth/rbac";
import { assertTeacherPermission } from "@/lib/permissions/service";
import { getEventDetail } from "@/lib/db/events";
import { resolveAudienceUserIds } from "@/lib/events/audience";
import { createNotifications } from "@/lib/notifications/service";
import { getAssignmentDueState, isValidDueDate } from "@/lib/assignments/due-date";
import type { ScopeContext } from "@/lib/auth/scope";
import type { AssignmentDTO } from "@/lib/assignments/types";
import type { CreateAssignmentInput, UpdateAssignmentInput } from "@/lib/assignments/validation";

export class AssignmentNotFoundError extends Error {
  constructor(message = "Ödev bulunamadı.") {
    super(message);
    this.name = "AssignmentNotFoundError";
  }
}

interface AssignmentRow {
  id: string;
  event_id: string;
  title: string;
  description: string | null;
  pdf_file_id: string | null;
  due_at: string | null;
  created_by: string | null;
  created_at: string;
}

const ASSIGNMENT_COLUMNS =
  "id, event_id, title, description, pdf_file_id, due_at, created_by, created_at";

async function hydrateAssignments(rows: AssignmentRow[]): Promise<AssignmentDTO[]> {
  if (rows.length === 0) return [];

  const admin = createAdminClient() as any;
  const fileIds = Array.from(
    new Set(rows.map((row) => row.pdf_file_id).filter((id): id is string => Boolean(id)))
  );

  const { data: files } = fileIds.length
    ? await admin.from("files").select("id, storage_key, size").in("id", fileIds)
    : { data: [] as { id: string; storage_key: string; size: number }[] };

  const fileMap = new Map<string, { file_name: string; size: number }>(
    (files || []).map((file: { id: string; storage_key: string; size: number }) => [
      file.id,
      {
        file_name: file.storage_key.split("/").pop() || file.storage_key,
        size: file.size,
      },
    ])
  );

  return rows.map((row) => ({
    ...row,
    due_state: getAssignmentDueState(row.due_at),
    pdf: row.pdf_file_id
      ? { id: row.pdf_file_id, ...(fileMap.get(row.pdf_file_id) || { file_name: "document.pdf", size: 0 }) }
      : null,
  }));
}

async function assertEventOwner(actor: ScopeContext, eventId: string): Promise<void> {
  const admin = createAdminClient() as any;
  const { data: event } = await admin
    .from("events")
    .select("created_by")
    .eq("id", eventId)
    .maybeSingle();

  if (!event) {
    throw new AssignmentNotFoundError("Etkinlik bulunamadı.");
  }

  if (!actor.roles.includes("SUPER_ADMIN") && event.created_by !== actor.userId) {
    throw new ForbiddenError("Ödevleri yalnızca etkinlik sahibi veya yönetici yönetebilir.");
  }
}

async function assertPdfUsable(actor: ScopeContext, pdfFileId: string): Promise<void> {
  const admin = createAdminClient() as any;
  const { data: file } = await admin
    .from("files")
    .select("id, owner_id, kind, av_scan_status")
    .eq("id", pdfFileId)
    .maybeSingle();

  if (!file) {
    throw new AssignmentNotFoundError("PDF dosyası bulunamadı.");
  }
  if (file.kind !== "PDF") {
    throw new Error("Yalnızca PDF dosyaları iliştirilebilir.");
  }
  if (file.av_scan_status === "infected") {
    throw new Error("Güvenlik taramasından geçemeyen dosya iliştirilemez.");
  }
  if (!actor.roles.includes("SUPER_ADMIN") && file.owner_id !== actor.userId) {
    throw new ForbiddenError("Yalnızca kendi yüklediğiniz PDF'leri iliştirebilirsiniz.");
  }
}

/**
 * GET /api/events/[id]/assignments — etkinliği görebilen herkes.
 */
export async function listAssignments(
  actor: ScopeContext,
  eventId: string
): Promise<AssignmentDTO[]> {
  // getEventDetail erişim kontrolünü (403/404) uygular.
  await getEventDetail(actor, eventId);

  const admin = createAdminClient() as any;
  const { data, error } = await admin
    .from("event_assignments")
    .select(ASSIGNMENT_COLUMNS)
    .eq("event_id", eventId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Ödevler listelenemedi: ${error.message}`);
  }

  return hydrateAssignments((data || []) as AssignmentRow[]);
}

/**
 * POST /api/events/[id]/assignments — ödev oluştur + isteğe bağlı PDF iliştir.
 */
export async function createAssignment(
  actor: ScopeContext,
  eventId: string,
  input: CreateAssignmentInput
): Promise<AssignmentDTO> {
  await assertEventOwner(actor, eventId);

  if (!isValidDueDate(input.dueAt)) {
    throw new Error("Teslim tarihi gelecekte olmalıdır.");
  }

  if (input.pdfFileId) {
    await assertTeacherPermission(
      actor,
      "can_send_pdf",
      "PDF paylaşma izniniz profilinizde kapalıdır."
    );
    await assertPdfUsable(actor, input.pdfFileId);
  }

  const admin = createAdminClient() as any;
  const { data: created, error } = await admin
    .from("event_assignments")
    .insert({
      event_id: eventId,
      title: input.title,
      description: input.description ?? null,
      due_at: input.dueAt ?? null,
      pdf_file_id: input.pdfFileId ?? null,
      created_by: actor.userId,
    })
    .select(ASSIGNMENT_COLUMNS)
    .single();

  if (error || !created) {
    throw new Error(`Ödev oluşturulamadı: ${error?.message ?? "bilinmeyen hata"}`);
  }

  const [assignment] = await hydrateAssignments([created as AssignmentRow]);

  // Hedef kitleye bildirim (fail-safe).
  try {
    const recipients = (await resolveAudienceUserIds(eventId)).filter((id) => id !== actor.userId);
    await createNotifications({
      userIds: recipients,
      type: input.pdfFileId ? "pdf_shared" : "class_announcement",
      payload: {
        event_id: eventId,
        assignment_id: assignment.id,
        title: assignment.title,
        has_pdf: Boolean(assignment.pdf_file_id),
        due_at: assignment.due_at,
      },
      push: {
        title: input.pdfFileId ? "Yeni PDF ödevi" : "Yeni ödev",
        body: assignment.title,
        data: { event_id: eventId, url: `/events/${eventId}` },
      },
    });
  } catch (err: unknown) {
    console.warn("[Assignments] notify failed:", err);
  }

  return assignment;
}

async function getAssignmentOrThrow(assignmentId: string): Promise<AssignmentRow> {
  const admin = createAdminClient() as any;
  const { data, error } = await admin
    .from("event_assignments")
    .select(ASSIGNMENT_COLUMNS)
    .eq("id", assignmentId)
    .maybeSingle();

  if (error) {
    throw new Error(`Ödev getirilemedi: ${error.message}`);
  }
  if (!data) {
    throw new AssignmentNotFoundError();
  }
  return data as AssignmentRow;
}

export async function updateAssignment(
  actor: ScopeContext,
  assignmentId: string,
  input: UpdateAssignmentInput
): Promise<AssignmentDTO> {
  const existing = await getAssignmentOrThrow(assignmentId);
  await assertEventOwner(actor, existing.event_id);

  if (input.dueAt !== undefined && !isValidDueDate(input.dueAt)) {
    throw new Error("Teslim tarihi gelecekte olmalıdır.");
  }

  if (input.pdfFileId) {
    await assertPdfUsable(actor, input.pdfFileId);
  }

  const updates: Record<string, unknown> = {};
  if (input.title !== undefined) updates.title = input.title;
  if (input.description !== undefined) updates.description = input.description;
  if (input.dueAt !== undefined) updates.due_at = input.dueAt;
  if (input.pdfFileId !== undefined) updates.pdf_file_id = input.pdfFileId;

  const admin = createAdminClient() as any;
  const { data: updated, error } = await admin
    .from("event_assignments")
    .update(updates)
    .eq("id", assignmentId)
    .select(ASSIGNMENT_COLUMNS)
    .single();

  if (error || !updated) {
    throw new Error(`Ödev güncellenemedi: ${error?.message ?? "bilinmeyen hata"}`);
  }

  const [assignment] = await hydrateAssignments([updated as AssignmentRow]);
  return assignment;
}

export async function deleteAssignment(actor: ScopeContext, assignmentId: string): Promise<void> {
  const existing = await getAssignmentOrThrow(assignmentId);
  await assertEventOwner(actor, existing.event_id);

  const admin = createAdminClient() as any;
  const { error } = await admin.from("event_assignments").delete().eq("id", assignmentId);
  if (error) {
    throw new Error(`Ödev silinemedi: ${error.message}`);
  }
}
