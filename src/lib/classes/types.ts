import type { ClassLevel, ClassStatus } from "@/types/database.types";

/**
 * İstemci ve sunucu tarafında paylaşılan sınıf DTO'ları.
 * API yanıtları bu şekillerle döner (bkz. docs/openapi.yaml Class / ClassDetail).
 */
export interface ClassMemberDTO {
  id: string;
  display_name: string;
  email: string;
  joined_at?: string | null;
}

export interface ClassSummaryDTO {
  id: string;
  name: string;
  level: ClassLevel;
  description: string | null;
  created_by: string | null;
  status: ClassStatus;
  created_at: string;
  updated_at: string;
  teacher_count: number;
  student_count: number;
}

export interface ClassDetailDTO extends ClassSummaryDTO {
  teachers: ClassMemberDTO[];
  students: ClassMemberDTO[];
}

export interface ClassMemberResultDTO {
  userId: string;
  displayName: string;
  email: string;
  role: "TEACHER" | "STUDENT";
}
