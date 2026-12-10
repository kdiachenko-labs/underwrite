# Deploying Underwrite (Multi-User) on Vercel + Supabase

This branch (`vercel-supabase`) is the hosted multi-user release candidate of Underwrite:
- **Auth & isolation:** Supabase Auth (email + password) + Postgres Row Level Security (`auth.uid() = user_id` on every table). Each user has their own private buy box, saved listings, searches, pipeline, notes, drafts, and JSON backup.
- **Invite gate (optional):** Set `UNDERWRITE_INVITE_CODE` so only you and the friends you share the code with can sign up and use your shared `ANTHROPIC_API_KEY`.
- **Serverless-ready:** Zero SQLite / native addons; `check_cache` is stored in Postgres so "Add to pipeline" works reliably across Vercel serverless invocations.

---

## 1. Set up Supabase (2 minutes)

1. In [Supabase](https://supabase.com/dashboard), open (or create) your project.
2. Go to **SQL Editor -> New query**, paste the full contents of [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql), and click **Run**.
   - This creates all 9 tables, indexes, and strict per-user RLS policies (safe to re-run).
3. Go to **Authentication -> Providers -> Email**:
   - Confirm **Email** is enabled.
   - Turn **OFF** **Confirm email** (so new users are signed in immediately after `/signup` with no confirmation email), **or** add `SUPABASE_SECRET_KEY` in Vercel to auto-confirm server-side.
4. Go to **Project Settings -> API** and copy:
   - **Project URL** -> `NEXT_PUBLIC_SUPABASE_URL`
   - **anon / public key** -> `NEXT_PUBLIC_SUPABASE_ANON_KEY`

---

## 2. Deploy on Vercel (2 minutes)

1. In [Vercel](https://vercel.com/new), import **`kdiachenko-labs/underwrite`**.
2. Set the **Production Branch** (or deploy from branch): **`vercel-supabase`**.
3. Under **Environment Variables**, add:

| Variable | Value | Required |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase Project URL | Yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your Supabase anon key | Yes |
| `ANTHROPIC_API_KEY` | Your Anthropic API key (`sk-ant-...`) | Recommended |
| `UNDERWRITE_INVITE_CODE` | Any short secret phrase to share with your friend | Recommended |
| `UNDERWRITE_MODEL_EXTRACT` | `claude-haiku-5-5` (fast & cheap for parsing listings) | Optional |
| `UNDERWRITE_MODEL` | `claude-sonnet-5-5` or `claude-opus-5-5` (for memos) | Optional |

4. Click **Deploy**.
5. Once deployed, copy your live URL (e.g. `https://underwrite-xyz.vercel.app`) and add it in Supabase -> **Authentication -> URL Configuration**:
   - **Site URL:** `https://underwrite-xyz.vercel.app`
   - **Redirect URLs:** `https://underwrite-xyz.vercel.app/auth/callback`

---

## 3. Smoke-test the release candidate

1. Open `https://your-app.vercel.app/api/health` -> verify `{"ok":true,"supabase":true,"ai":true,"inviteOnly":true}`.
2. Open `/signup` -> create your account (using your invite code if set) -> complete the 3-question buy box setup.
3. Open **Settings & data** -> click **Test connection** under AI to confirm your Anthropic API key is live.
4. Open **Check a deal** -> paste a real listing -> verify AI extraction + memo -> click **Add to pipeline**.
5. Share the live URL (and invite code) with your friend — their account starts clean and sees none of your data.
