import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { AUTH_CONFIG } from '@/lib/auth/config';

/**
 * Route handler for Supabase Auth redirect callbacks.
 * Processes confirmation codes (email verification, password recovery, invite).
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next');
  const type = searchParams.get('type');
  const error = searchParams.get('error');
  const errorDescription = searchParams.get('error_description');

  if (error) {
    const errorUrl = new URL(AUTH_CONFIG.REDIRECTS.DEFAULT_LOGIN, origin);
    errorUrl.searchParams.set('auth_error', errorDescription || error);
    return NextResponse.redirect(errorUrl);
  }

  if (code) {
    const supabase = createServerSupabaseClient();
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

    if (!exchangeError) {
      let redirectPath: string = AUTH_CONFIG.REDIRECTS.STUDENT_HOME;

      if (next && next.startsWith('/')) {
        redirectPath = next;
      } else if (type === 'recovery') {
        redirectPath = AUTH_CONFIG.REDIRECTS.RESET_PASSWORD;
      } else if (type === 'invite' || type === 'signup') {
        redirectPath = AUTH_CONFIG.REDIRECTS.STUDENT_HOME;
      }

      return NextResponse.redirect(new URL(redirectPath, origin));
    }
  }

  const failureUrl = new URL(AUTH_CONFIG.REDIRECTS.DEFAULT_LOGIN, origin);
  failureUrl.searchParams.set('auth_error', 'Invalid or expired authentication link');
  return NextResponse.redirect(failureUrl);
}
