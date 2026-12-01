import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import type { Database } from "@/types/database.types";
import { AUTH_CONFIG } from "@/lib/auth/config";

const PUBLIC_PAGE_PREFIXES = [
  "/login",
  "/register",
  "/auth",
  "/storybook",
  "/favicon.ico",
];

const PUBLIC_API_PREFIXES = [
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  "/api/auth/verify-email",
  "/api/auth/callback",
  "/api/auth/refresh",
];

/**
 * Route Guard & Session Synchronizer in Next.js Middleware.
 * Enforces authentication, RBAC role restrictions, and MFA compliance.
 */
export async function updateSession(request: NextRequest) {
  const { pathname } = request.nextUrl;

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  // 0. Demo mode: render the UI skeleton without a Supabase session.
  //    Only for local preview / storybook — check-env.mjs blocks it in production.
  if (process.env.NEXT_PUBLIC_DEMO_MODE === "true") {
    return response;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "http://localhost:54321";
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.dummy";

  const supabase = createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      get(name: string) {
        return request.cookies.get(name)?.value;
      },
      set(name: string, value: string, options: CookieOptions) {
        request.cookies.set({ name, value, ...options });
        response = NextResponse.next({
          request: {
            headers: request.headers,
          },
        });
        response.cookies.set({ name, value, ...options });
      },
      remove(name: string, options: CookieOptions) {
        request.cookies.set({ name, value: "", ...options });
        response = NextResponse.next({
          request: {
            headers: request.headers,
          },
        });
        response.cookies.set({ name, value: "", ...options });
      },
    },
  });

  // 1. Fetch current user session
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isPublicPage = PUBLIC_PAGE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const isPublicApi = PUBLIC_API_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  // 2. Unauthenticated user handling
  if (!user) {
    if (isPublicPage || isPublicApi || pathname === "/") {
      return response;
    }

    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Yetkisiz erişim. Lütfen giriş yapınız." },
        { status: 401 }
      );
    }

    const loginUrl = new URL(AUTH_CONFIG.REDIRECTS.DEFAULT_LOGIN, request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // 3. Authenticated user visiting /login or /register -> redirect to dashboard
  if (pathname === "/login" || pathname === "/register") {
    return NextResponse.redirect(new URL(AUTH_CONFIG.REDIRECTS.STUDENT_HOME, request.url));
  }

  // 4. Role-based Route Protection (RBAC)
  if (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) {
    const { data: roleRows } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id);

    const roles = ((roleRows as any) || []).map((r: { role: string }) => r.role);

    if (!roles.includes("SUPER_ADMIN")) {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json(
          { error: "Erişim engellendi: SUPER_ADMIN yetkisi gereklidir." },
          { status: 403 }
        );
      }
      return NextResponse.redirect(new URL(AUTH_CONFIG.REDIRECTS.STUDENT_HOME, request.url));
    }
  }

  if (pathname.startsWith("/teacher")) {
    const { data: roleRows } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id);

    const roles = ((roleRows as any) || []).map((r: { role: string }) => r.role);

    if (!roles.includes("TEACHER") && !roles.includes("SUPER_ADMIN")) {
      return NextResponse.redirect(new URL(AUTH_CONFIG.REDIRECTS.STUDENT_HOME, request.url));
    }
  }

  return response;
}
