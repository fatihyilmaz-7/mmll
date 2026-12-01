import type { AssignmentDueState } from "@/lib/assignments/due-date";

export interface AssignmentDTO {
  id: string;
  event_id: string;
  title: string;
  description: string | null;
  pdf_file_id: string | null;
  due_at: string | null;
  created_by: string | null;
  created_at: string;
  due_state: AssignmentDueState;
  pdf: {
    id: string;
    file_name: string;
    size: number;
  } | null;
}
