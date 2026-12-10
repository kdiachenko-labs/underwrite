import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const upsertMock = vi.fn().mockResolvedValue({ error: null });
const signUpMock = vi.fn();
const signInWithPasswordMock = vi.fn();
const createUserMock = vi.fn();
let adminEnabled = true;

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: {
      signUp: signUpMock,
      signInWithPassword: signInWithPasswordMock,
    },
    from: () => ({ upsert: upsertMock }),
  })),
  createSupabaseAdminClient: vi.fn(() =>
    adminEnabled
      ? {
          auth: {
            admin: {
              createUser: createUserMock,
            },
          },
        }
      : null,
  ),
}));

import { POST } from "./route";

function req(body: Record<string, unknown>) {
  return new Request("https://underwrite-pi.vercel.app/api/auth/signup", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/auth/signup (instant signup, no email confirmation)", () => {
  const origInvite = process.env.UNDERWRITE_INVITE_CODE;

  beforeEach(() => {
    vi.clearAllMocks();
    adminEnabled = true;
    delete process.env.UNDERWRITE_INVITE_CODE;
  });

  afterEach(() => {
    if (origInvite === undefined) delete process.env.UNDERWRITE_INVITE_CODE;
    else process.env.UNDERWRITE_INVITE_CODE = origInvite;
  });

  it("auto-confirms via Admin API and signs in immediately when SUPABASE_SECRET_KEY is configured", async () => {
    createUserMock.mockResolvedValue({ data: { user: { id: "u-1" } }, error: null });
    signInWithPasswordMock.mockResolvedValue({ data: { user: { id: "u-1" }, session: { access_token: "tok" } }, error: null });

    const res = await POST(req({ name: "Alex", email: "Alex@Example.com", password: "password123" }));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({ ok: true });
    expect(createUserMock).toHaveBeenCalledWith({
      email: "alex@example.com",
      password: "password123",
      email_confirm: true,
      user_metadata: { name: "Alex" },
    });
    expect(signInWithPasswordMock).toHaveBeenCalledWith({ email: "alex@example.com", password: "password123" });
    expect(upsertMock).toHaveBeenCalled();
    expect(signUpMock).not.toHaveBeenCalled();
  });

  it("returns 409 when Admin API reports duplicate email", async () => {
    createUserMock.mockResolvedValue({ data: { user: null }, error: { message: "A user with this email address has already been registered" } });

    const res = await POST(req({ email: "dup@example.com", password: "password123" }));
    expect(res.status).toBe(409);
    expect((await res.json()).error).toContain("already exists");
  });

  it("signs in immediately via standard signUp when Confirm email is disabled in Supabase", async () => {
    adminEnabled = false;
    signUpMock.mockResolvedValue({
      data: { user: { id: "u-2", identities: [{ id: "id-1" }] }, session: { access_token: "tok" } },
      error: null,
    });

    const res = await POST(req({ name: "Sam", email: "sam@example.com", password: "password123" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(signUpMock).toHaveBeenCalledWith({
      email: "sam@example.com",
      password: "password123",
      options: { data: { name: "Sam" } },
    });
  });

  it("never tells users to confirm via email if Supabase still returns no session", async () => {
    adminEnabled = false;
    signUpMock.mockResolvedValue({
      data: { user: { id: "u-3", identities: [{ id: "id-1" }] }, session: null },
      error: null,
    });

    const res = await POST(req({ email: "new@example.com", password: "password123" }));
    const json = await res.json();
    expect(res.status).toBe(500);
    expect(json.needsConfirmation).toBeUndefined();
    expect(json.error).toContain("Confirm email");
  });

  it("enforces UNDERWRITE_INVITE_CODE when set", async () => {
    process.env.UNDERWRITE_INVITE_CODE = "secret-code";
    const res = await POST(req({ email: "a@b.com", password: "password123", inviteCode: "wrong" }));
    expect(res.status).toBe(403);
  });
});
