import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import {
  getSupabasePublishableKey,
  getSupabaseUrl,
  isSupabaseConfigured,
} from "@/lib/supabase/env";

const PUBLIC_PREFIXES = [
  "/login",
  "/register",
  "/auth",
  "/api/auth/",
  "/manifest.json",
  "/sw.js",
  "/assets",
];

const MUTATION_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);

/**
 * Supabase SSR Session Guard + Same-Origin CSRF Protection Middleware.
 */
export async function updateSession(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Same-Origin CSRF verification on state-changing API routes
  if (pathname.startsWith("/api/") && MUTATION_METHODS.has(request.method.toUpperCase())) {
    const originHeader = request.headers.get("origin");
    const hostHeader = request.headers.get("x-forwarded-host") || request.headers.get("host");
    if (originHeader && hostHeader) {
      try {
        const originHost = new URL(originHeader).host;
        if (originHost !== hostHeader) {
          return NextResponse.json(
            { error: "CSRF koruması: geçersiz kaynak isteği." },
            { status: 403 }
          );
        }
      } catch {
        return NextResponse.json({ error: "Geçersiz Origin başlığı." }, { status: 403 });
      }
    }
  }

  const isPublic = PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const supabaseUrl = getSupabaseUrl();
  const supabaseKey = getSupabasePublishableKey();

  if (!isSupabaseConfigured()) {
    if (isPublic) return NextResponse.next();
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Sunucu Supabase yapılandırması eksik.", code: "SUPABASE_NOT_CONFIGURED" },
        { status: 503 }
      );
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  let response = NextResponse.next({
    request: { headers: request.headers },
  });

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      get(name: string) {
        return request.cookies.get(name)?.value;
      },
      set(name: string, value: string, options: CookieOptions) {
        request.cookies.set({ name, value, ...options });
        response = NextResponse.next({
          request: { headers: request.headers },
        });
        response.cookies.set({ name, value, ...options });
      },
      remove(name: string, options: CookieOptions) {
        request.cookies.set({ name, value: "", ...options });
        response = NextResponse.next({
          request: { headers: request.headers },
        });
        response.cookies.set({ name, value: "", ...options });
      },
    },
  });

  let isAuthenticated = false;
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    isAuthenticated = Boolean(user);
  } catch {
    isAuthenticated = false;
  }

  if (!isAuthenticated) {
    if (isPublic) return response;
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Yetkisiz erişim. Lütfen giriş yapınız." },
        { status: 401 }
      );
    }
    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/") loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (pathname === "/login" || pathname === "/register") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return response;
}
