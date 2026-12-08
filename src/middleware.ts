import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Multi-user hosted guards:
// 1. Refresh Supabase Auth session cookies on every request.
// 2. Require a signed-in user for all app pages and API routes (except login, signup, auth callback, health).
// 3. Reject cross-origin state-changing requests (CSRF guard).

const WRITE = new Set(["POST", "PATCH", "PUT", "DELETE"]);
const PUBLIC_PATHS = ["/login", "/signup", "/auth/callback", "/api/auth/", "/api/health"];

function isPublic(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p));
}

function safeHost(origin: string): string | null {
  try {
    return new URL(origin).host;
  } catch {
    return null;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (WRITE.has(req.method)) {
    const origin = req.headers.get("origin");
    const site = req.headers.get("sec-fetch-site");
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    const sameOrigin = origin ? safeHost(origin) === host : site == null || site === "same-origin" || site === "none";
    if (!sameOrigin) {
      return NextResponse.json({ error: "Changes are only accepted from Underwrite's own pages." }, { status: 403 });
    }
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  const validUrl = Boolean(url && /^https?:\/\/.+/.test(url));
  if (!validUrl || !key) {
    // Allow health & login pages to render a clear configuration notice if env vars aren't set yet.
    if (isPublic(pathname)) return NextResponse.next();
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Supabase environment variables are not configured." }, { status: 503 });
    }
    return NextResponse.redirect(new URL("/login", req.url));
  }

  let response = NextResponse.next({ request: req });
  let user = null;
  try {
    const supabase = createServerClient(url!, key, {
      cookies: {
        getAll() {
          return req.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => req.cookies.set(name, value));
          response = NextResponse.next({ request: req });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    });
    const { data } = await supabase.auth.getUser();
    user = data.user ?? null;
  } catch (e) {
    console.error("[middleware] Supabase auth check failed:", e);
    if (isPublic(pathname)) return response;
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Authentication service check failed. Verify NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY." }, { status: 503 });
    }
    return NextResponse.redirect(new URL("/login", req.url));
  }

  if (!user && !isPublic(pathname)) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Sign in required." }, { status: 401 });
    }
    const loginUrl = new URL("/login", req.url);
    if (pathname !== "/") loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (user && (pathname === "/login" || pathname === "/signup")) {
    return NextResponse.redirect(new URL("/", req.url));
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
