import type { GroupType } from "@/types/database.types";

export interface GroupMemberDTO {
  id: string;
  display_name: string;
  email: string;
  joined_at?: string | null;
}

export interface GroupSummaryDTO {
  id: string;
  name: string;
  type: GroupType;
  description: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  member_count: number;
}

export interface GroupDetailDTO extends GroupSummaryDTO {
  members: GroupMemberDTO[];
}
