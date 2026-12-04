/**
 * Database schema type definitions for PostgreSQL 16 / Supabase
 * Spec Reference: Master Prompt §5 (Veri Modeli)
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type UserRole = "STUDENT" | "TEACHER" | "SUPER_ADMIN";
export type UserStatus = "pending" | "active" | "frozen" | "suspended";
export type TopicType = "GAME" | "FILM" | "SPEAKING_CLUB" | "LESSON";
export type LinkKind = "INTERNAL_GAME" | "SPEAKING_ROOM" | "GOOGLE_MEET";
export type EventStatus = "draft" | "scheduled" | "live" | "ended" | "cancelled";
export type MessageKind = "TEXT" | "PDF" | "SYSTEM" | "CALL_INVITE";
export type ClassLevel = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
export type ClassStatus = "active" | "archived";
export type GroupType = "custom" | "class_auto";
export type GroupMemberRole = "admin" | "member";
export type ConversationType = "DIRECT" | "GROUP" | "CLASS" | "EVENT";
export type FileKind = "PDF" | "AVATAR";
export type AvScanStatus = "pending" | "clean" | "infected";
export type NotificationType =
  | "new_message"
  | "event_reminder"
  | "lesson_call"
  | "pdf_shared"
  | "class_announcement"
  | "system";
export type PushPlatform = "web" | "ios" | "android";

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          email: string;
          display_name: string;
          first_name: string | null;
          last_name: string | null;
          avatar_url: string | null;
          birth_date_enc: string | null;
          phone_enc: string | null;
          locale: string;
          status: UserStatus;
          frozen_until: string | null;
          email_verified_at: string | null;
          last_seen_at: string | null;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          email: string;
          display_name: string;
          first_name?: string | null;
          last_name?: string | null;
          avatar_url?: string | null;
          birth_date_enc?: string | null;
          phone_enc?: string | null;
          locale?: string;
          status?: UserStatus;
          frozen_until?: string | null;
          email_verified_at?: string | null;
          last_seen_at?: string | null;
          deleted_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["users"]["Insert"]>;
      };
      user_roles: {
        Row: {
          id: string;
          user_id: string;
          role: UserRole;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          role: UserRole;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["user_roles"]["Insert"]>;
      };
      student_profiles: {
        Row: {
          user_id: string;
          target_level: string | null;
          current_level: string | null;
          target_language_variant: "British" | "American";
          three_month_goal_text: string | null;
          goal_set_at: string | null;
          goal_progress: number;
          bio: string | null;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          target_level?: string | null;
          current_level?: string | null;
          target_language_variant?: "British" | "American";
          three_month_goal_text?: string | null;
          goal_set_at?: string | null;
          goal_progress?: number;
          bio?: string | null;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["student_profiles"]["Insert"]>;
      };
      teacher_permission_profiles: {
        Row: {
          id: string;
          name: string;
          permissions: Json;
          is_template: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          permissions?: Json;
          is_template?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["teacher_permission_profiles"]["Insert"]>;
      };
      invitations: {
        Row: {
          id: string;
          token_hash: string;
          role: UserRole;
          class_id: string | null;
          group_id: string | null;
          created_by: string;
          expires_at: string;
          used_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          token_hash: string;
          role: UserRole;
          class_id?: string | null;
          group_id?: string | null;
          created_by: string;
          expires_at: string;
          used_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["invitations"]["Insert"]>;
      };
      mfa_backup_codes: {
        Row: {
          id: string;
          user_id: string;
          code_hash: string;
          used_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          code_hash: string;
          used_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["mfa_backup_codes"]["Insert"]>;
      };
      auth_sessions: {
        Row: {
          id: string;
          user_id: string;
          refresh_token_hash: string;
          family_id: string;
          device_info: Json;
          ip: string | null;
          user_agent: string | null;
          is_revoked: boolean;
          created_at: string;
          last_used_at: string;
          revoked_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          refresh_token_hash: string;
          family_id: string;
          device_info?: Json;
          ip?: string | null;
          user_agent?: string | null;
          is_revoked?: boolean;
          created_at?: string;
          last_used_at?: string;
          revoked_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["auth_sessions"]["Insert"]>;
      };
      audit_logs: {
        Row: {
          id: string;
          actor_id: string | null;
          actor_role: string | null;
          action: string;
          target_type: string | null;
          target_id: string | null;
          ip: string | null;
          user_agent: string | null;
          changes: Json;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          actor_id?: string | null;
          actor_role?: string | null;
          action: string;
          target_type?: string | null;
          target_id?: string | null;
          ip?: string | null;
          user_agent?: string | null;
          changes?: Json;
          metadata?: Json;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["audit_logs"]["Insert"]>;
      };
      activity_events: {
        Row: {
          id: string;
          user_id: string;
          event_type: string;
          session_id: string | null;
          entity_type: string | null;
          entity_id: string | null;
          payload: Json;
          client_timestamp: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          event_type: string;
          session_id?: string | null;
          entity_type?: string | null;
          entity_id?: string | null;
          payload?: Json;
          client_timestamp?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["activity_events"]["Insert"]>;
      };
      teacher_profiles: {
        Row: {
          user_id: string;
          bio: string | null;
          specialties: string[];
          permission_profile_id: string | null;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          bio?: string | null;
          specialties?: string[];
          permission_profile_id?: string | null;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["teacher_profiles"]["Insert"]>;
      };
      classes: {
        Row: {
          id: string;
          name: string;
          level: ClassLevel;
          description: string | null;
          created_by: string | null;
          status: ClassStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          level?: ClassLevel;
          description?: string | null;
          created_by?: string | null;
          status?: ClassStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["classes"]["Insert"]>;
      };
      class_teachers: {
        Row: {
          class_id: string;
          teacher_id: string;
          created_at: string;
        };
        Insert: {
          class_id: string;
          teacher_id: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["class_teachers"]["Insert"]>;
      };
      class_students: {
        Row: {
          class_id: string;
          student_id: string;
          joined_at: string;
          left_at: string | null;
        };
        Insert: {
          class_id: string;
          student_id: string;
          joined_at?: string;
          left_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["class_students"]["Insert"]>;
      };
      groups: {
        Row: {
          id: string;
          name: string;
          type: GroupType;
          created_by: string | null;
          description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          type?: GroupType;
          created_by?: string | null;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["groups"]["Insert"]>;
      };
      group_members: {
        Row: {
          group_id: string;
          user_id: string;
          role_in_group: GroupMemberRole;
          joined_at: string;
          left_at: string | null;
        };
        Insert: {
          group_id: string;
          user_id: string;
          role_in_group?: GroupMemberRole;
          joined_at?: string;
          left_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["group_members"]["Insert"]>;
      };
      conversations: {
        Row: {
          id: string;
          type: ConversationType;
          ref_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          type: ConversationType;
          ref_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["conversations"]["Insert"]>;
      };
      conversation_members: {
        Row: {
          conversation_id: string;
          user_id: string;
          last_read_message_id: string | null;
          muted_until: string | null;
          joined_at: string;
        };
        Insert: {
          conversation_id: string;
          user_id: string;
          last_read_message_id?: string | null;
          muted_until?: string | null;
          joined_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["conversation_members"]["Insert"]>;
      };
      messages: {
        Row: {
          id: string;
          conversation_id: string;
          sender_id: string | null;
          kind: MessageKind;
          body: string | null;
          file_id: string | null;
          call_id: string | null;
          created_at: string;
          edited_at: string | null;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          sender_id?: string | null;
          kind?: MessageKind;
          body?: string | null;
          file_id?: string | null;
          call_id?: string | null;
          created_at?: string;
          edited_at?: string | null;
          deleted_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["messages"]["Insert"]>;
      };
      files: {
        Row: {
          id: string;
          owner_id: string | null;
          kind: FileKind;
          storage_key: string;
          mime: string;
          size: number;
          sha256: string | null;
          av_scan_status: AvScanStatus;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string | null;
          kind?: FileKind;
          storage_key: string;
          mime: string;
          size: number;
          sha256?: string | null;
          av_scan_status?: AvScanStatus;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["files"]["Insert"]>;
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          type: NotificationType;
          payload: Json;
          delivered_at: string | null;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          type: NotificationType;
          payload?: Json;
          delivered_at?: string | null;
          read_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["notifications"]["Insert"]>;
      };
      push_subscriptions: {
        Row: {
          id: string;
          user_id: string;
          endpoint: string;
          keys: Json;
          platform: PushPlatform;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          endpoint: string;
          keys: Json;
          platform?: PushPlatform;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["push_subscriptions"]["Insert"]>;
      };
      notification_preferences: {
        Row: {
          user_id: string;
          preferences: Json;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          preferences?: Json;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["notification_preferences"]["Insert"]>;
      };
      speaking_rooms: {
        Row: {
          id: string;
          title: string;
          topic_text: string;
          level: string;
          meeting_url: string | null;
          meeting_passcode: string | null;
          created_by_teacher: string;
          status: "open" | "closed";
          livekit_room_name: string;
          capacity: number;
          started_at: string;
          ended_at: string | null;
        };
        Insert: {
          id?: string;
          title: string;
          topic_text: string;
          level: string;
          meeting_url?: string | null;
          meeting_passcode?: string | null;
          created_by_teacher: string;
          livekit_room_name: string;
          capacity?: number;
          status?: "open" | "closed";
          started_at?: string;
          ended_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["speaking_rooms"]["Insert"]>;
      };
      events: {
        Row: {
          id: string;
          title: string;
          topic_type: TopicType;
          link_kind: LinkKind;
          link_target: string;
          cover_image_url: string | null;
          description: string | null;
          starts_at: string;
          ends_at: string | null;
          status: EventStatus;
          created_by: string;
          max_participants: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          topic_type: TopicType;
          link_kind: LinkKind;
          link_target: string;
          cover_image_url?: string | null;
          description?: string | null;
          starts_at: string;
          ends_at?: string | null;
          status?: EventStatus;
          created_by: string;
          max_participants?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["events"]["Insert"]>;
      };
      event_participants: {
        Row: {
          event_id: string;
          user_id: string;
          joined_at: string;
          left_at: string | null;
        };
        Insert: {
          event_id: string;
          user_id: string;
          joined_at?: string;
          left_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["event_participants"]["Insert"]>;
      };
      event_audiences: {
        Row: {
          id: string;
          event_id: string;
          audience_type: "USER" | "GROUP" | "CLASS" | "ALL";
          audience_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          audience_type: "USER" | "GROUP" | "CLASS" | "ALL";
          audience_id?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["event_audiences"]["Insert"]>;
      };
      event_assignments: {
        Row: {
          id: string;
          event_id: string;
          title: string;
          description: string | null;
          pdf_file_id: string | null;
          due_at: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          title: string;
          description?: string | null;
          pdf_file_id?: string | null;
          due_at?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["event_assignments"]["Insert"]>;
      };
      games: {
        Row: {
          id: string;
          slug: string;
          name: string;
          category: string;
          mode: "solo" | "competitive";
          cefr_range: string;
          config: Json;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          name: string;
          category: string;
          mode?: "solo" | "competitive";
          cefr_range: string;
          config?: Json;
          is_active?: boolean;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["games"]["Insert"]>;
      };
    };
  };
}
