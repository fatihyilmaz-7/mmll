/**
 * Database schema type definitions for PostgreSQL 16 / Supabase
 * Spec Reference: Master Prompt §5 (Veri Modeli)
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type UserRole = "STUDENT" | "TEACHER" | "SUPER_ADMIN";
export type UserStatus = "pending" | "active" | "suspended";
export type TopicType = "GAME" | "FILM" | "SPEAKING_CLUB" | "LESSON";
export type LinkKind = "INTERNAL_GAME" | "SPEAKING_ROOM" | "GOOGLE_MEET";
export type EventStatus = "draft" | "scheduled" | "live" | "ended" | "cancelled";
export type MessageKind = "TEXT" | "PDF" | "SYSTEM" | "CALL_INVITE";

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
          locale: string;
          status: UserStatus;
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
          locale?: string;
          status?: UserStatus;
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
          user_id: string;
          role: UserRole;
        };
        Update: Partial<Database["public"]["Tables"]["user_roles"]["Insert"]>;
      };
      classes: {
        Row: {
          id: string;
          name: string;
          level: string;
          description: string | null;
          created_by: string;
          status: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          name: string;
          level: string;
          description?: string | null;
          created_by: string;
          status?: string;
        };
        Update: Partial<Database["public"]["Tables"]["classes"]["Insert"]>;
      };
      speaking_rooms: {
        Row: {
          id: string;
          title: string;
          topic_text: string;
          level: string;
          created_by_teacher: string;
          status: "open" | "closed";
          livekit_room_name: string;
          capacity: number;
          started_at: string;
          ended_at: string | null;
        };
        Insert: {
          title: string;
          topic_text: string;
          level: string;
          created_by_teacher: string;
          livekit_room_name: string;
          capacity?: number;
          status?: "open" | "closed";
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
        };
        Update: Partial<Database["public"]["Tables"]["events"]["Insert"]>;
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
          slug: string;
          name: string;
          category: string;
          mode?: "solo" | "competitive";
          cefr_range: string;
          config?: Json;
          is_active?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["games"]["Insert"]>;
      };
    };
  };
}
