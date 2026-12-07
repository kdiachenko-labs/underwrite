import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export const metadata = { title: "Create account · Underwrite" };

export default function SignupPage() {
  return (
    <Suspense>
      <AuthForm mode="signup" configured={isSupabaseConfigured()} inviteRequired={Boolean(process.env.UNDERWRITE_INVITE_CODE?.trim())} />
    </Suspense>
  );
}
