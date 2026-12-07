import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export const metadata = { title: "Sign in · Underwrite" };

export default function LoginPage() {
  return (
    <Suspense>
      <AuthForm mode="login" configured={isSupabaseConfigured()} />
    </Suspense>
  );
}
