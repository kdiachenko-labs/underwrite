import "server-only";
import { cache } from "react";
import type { User } from "@supabase/supabase-js";
import { createSupabaseServerClient, isSupabaseConfigured } from "./server";

export class UnauthorizedError extends Error {
  constructor(message = "Sign in required") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

/** Per-request memoized authenticated user lookup (validates JWT with Supabase Auth). */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  if (!isSupabaseConfigured()) return null;
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    return data.user;
  } catch (e) {
    console.error("[auth] getCurrentUser failed:", e);
    return null;
  }
});

/** Authenticated Supabase client + user id; throws UnauthorizedError when signed out. */
export async function requireAuth() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new UnauthorizedError();
  return { supabase, user: data.user, userId: data.user.id };
}
