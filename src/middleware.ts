import { NextResponse, type NextRequest } from "next/server";

// Underwrite has no accounts: whoever can reach it owns the data. Two guards keep that safe.
// 1. Changes (POST, PATCH, PUT, DELETE) are accepted only from the app's own pages, so another
//    website open in your browser can't add, edit or delete your deals behind your back.
// 2. Self-hosting on a server? Set UNDERWRITE_PASSWORD and the browser asks for it (HTTP Basic auth).

const WRITE = new Set(["POST", "PATCH", "PUT", "DELETE"]);

export function middleware(req: NextRequest) {
  const password = process.env.UNDERWRITE_PASSWORD;
  if (password) {
    const [scheme, encoded] = (req.headers.get("authorization") ?? "").split(" ");
    const given = scheme === "Basic" && encoded ? atob(encoded).split(":").slice(1).join(":") : null;
    if (given !== password) {
      return new NextResponse("Password required", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="Underwrite"' } });
    }
  }
  if (WRITE.has(req.method)) {
    const origin = req.headers.get("origin");
    const site = req.headers.get("sec-fetch-site");
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    const sameOrigin = origin ? safeHost(origin) === host : site == null || site === "same-origin" || site === "none";
    if (!sameOrigin) return NextResponse.json({ error: "Changes are only accepted from Underwrite's own pages." }, { status: 403 });
  }
  return NextResponse.next();
}

function safeHost(origin: string): string | null {
  try {
    return new URL(origin).host;
  } catch {
    return null;
  }
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
