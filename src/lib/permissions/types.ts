import type { Json } from "@/types/database.types";

export type StudentDataScope = "none" | "own_students" | "all_class";
export type DetailLevel = "none" | "summary" | "detailed";
export type MetricsTimeWindow = "7d" | "30d" | "90d" | "unlimited";

/**
 * Öğretmen izin matrisi — docs/PERMISSIONS.md §3.
 */
export interface TeacherPermissions {
  view_student_game_metrics: StudentDataScope;
  view_student_session_logs: DetailLevel;
  view_student_speaking_stats: DetailLevel;
  view_student_error_analysis: boolean;
  metrics_time_window: MetricsTimeWindow;
  view_student_pii: boolean;
  can_create_events: boolean;
  can_create_groups: boolean;
  can_start_lesson_call: boolean;
  can_send_pdf: boolean;
  can_export_data: boolean;
  can_view_speaking_recordings: boolean;
  can_add_outside_students: boolean;
  max_group_size: number;
  max_event_participants: number;
}

export const PERMISSION_KEYS = [
  "view_student_game_metrics",
  "view_student_session_logs",
  "view_student_speaking_stats",
  "view_student_error_analysis",
  "metrics_time_window",
  "view_student_pii",
  "can_create_events",
  "can_create_groups",
  "can_start_lesson_call",
  "can_send_pdf",
  "can_export_data",
  "can_view_speaking_recordings",
  "can_add_outside_students",
  "max_group_size",
  "max_event_participants",
] as const satisfies readonly (keyof TeacherPermissions)[];

/** Standard şablon, eksik anahtarlar için varsayılan olarak kullanılır. */
export const DEFAULT_TEACHER_PERMISSIONS: TeacherPermissions = {
  view_student_game_metrics: "own_students",
  view_student_session_logs: "summary",
  view_student_speaking_stats: "summary",
  view_student_error_analysis: true,
  metrics_time_window: "30d",
  view_student_pii: false,
  can_create_events: true,
  can_create_groups: true,
  can_start_lesson_call: true,
  can_send_pdf: true,
  can_export_data: false,
  can_view_speaking_recordings: false,
  can_add_outside_students: false,
  max_group_size: 25,
  max_event_participants: 50,
};

export const PERMISSION_TEMPLATES = {
  Junior: {
    ...DEFAULT_TEACHER_PERMISSIONS,
    view_student_error_analysis: false,
    metrics_time_window: "7d",
    can_start_lesson_call: false,
    max_group_size: 25,
    max_event_participants: 50,
  },
  Standard: DEFAULT_TEACHER_PERMISSIONS,
  Lead: {
    ...DEFAULT_TEACHER_PERMISSIONS,
    view_student_game_metrics: "all_class",
    view_student_session_logs: "detailed",
    view_student_speaking_stats: "detailed",
    metrics_time_window: "90d",
    can_export_data: true,
    can_add_outside_students: true,
    max_group_size: 100,
    max_event_participants: 100,
  },
} as const satisfies Record<string, TeacherPermissions>;

export type PermissionTemplateName = keyof typeof PERMISSION_TEMPLATES;

/**
 * DB'den gelen kısmi/bilinmeyen JSON'u tam izin matrisine normalize eder.
 */
export function normalizePermissions(raw: Json | null | undefined): TeacherPermissions {
  const source = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as Record<
    string,
    Json | undefined
  >;

  const result = { ...DEFAULT_TEACHER_PERMISSIONS };
  for (const key of PERMISSION_KEYS) {
    const value = source[key];
    if (value === undefined || value === null) continue;

    const defaultValue = result[key];
    if (typeof defaultValue === "boolean" && typeof value === "boolean") {
      (result as Record<string, unknown>)[key] = value;
    } else if (typeof defaultValue === "number" && typeof value === "number") {
      (result as Record<string, unknown>)[key] = Math.max(0, Math.floor(value));
    } else if (typeof defaultValue === "string" && typeof value === "string") {
      (result as Record<string, unknown>)[key] = value;
    }
  }

  return result;
}
