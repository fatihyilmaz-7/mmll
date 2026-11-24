import { createServerSupabaseClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import type { UserRole, UserStatus } from '@/types/database.types';

export interface UserProfile {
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

export interface StudentProfileData {
  target_level: string | null;
  current_level: string | null;
  target_language_variant: 'British' | 'American';
  three_month_goal_text: string | null;
  goal_set_at: string | null;
  goal_progress: number;
  bio: string | null;
}

export interface TeacherProfileData {
  bio: string | null;
  specialties: string[];
  permission_profile_id: string | null;
}

/**
 * Fetch a user's full profile including roles
 */
export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  const supabase = createServerSupabaseClient() as any;

  const { data: user, error: userError } = await supabase
    .from('users')
    .select('*')
    .eq('id', userId)
    .is('deleted_at', null)
    .single();

  if (userError || !user) {
    return null;
  }

  const { data: roleRows } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', userId);

  const roles = (roleRows || []).map((r: any) => r.role as UserRole);

  return {
    ...user,
    roles,
  };
}

/**
 * Update user basic profile
 */
export async function updateUserProfile(
  userId: string,
  updates: Partial<Pick<UserProfile, 'display_name' | 'first_name' | 'last_name' | 'avatar_url' | 'locale'>>
): Promise<boolean> {
  const supabase = createServerSupabaseClient() as any;

  const { error } = await supabase
    .from('users')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId);

  return !error;
}

/**
 * Update user last seen timestamp
 */
export async function updateLastSeen(userId: string): Promise<void> {
  const adminClient = createAdminClient() as any;
  await adminClient
    .from('users')
    .update({
      last_seen_at: new Date().toISOString(),
    })
    .eq('id', userId);
}

/**
 * Soft delete a user profile
 */
export async function softDeleteUser(userId: string): Promise<boolean> {
  const adminClient = createAdminClient() as any;

  const { error } = await adminClient
    .from('users')
    .update({
      deleted_at: new Date().toISOString(),
      status: 'suspended' as UserStatus,
    })
    .eq('id', userId);

  return !error;
}
