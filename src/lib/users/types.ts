import type { UserRole, UserStatus } from "@/types/database.types";

export interface AdminUserDTO {
  id: string;
  email: string;
  display_name: string;
  first_name: string | null;
  last_name: string | null;
  avatar_url: string | null;
  locale: string;
  status: UserStatus;
  roles: UserRole[];
  email_verified_at: string | null;
  last_seen_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}
