import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { NavLinks } from "@/components/NavLinks";
import { UserMenu } from "@/components/UserMenu";
import { hasSampleDeals } from "@/lib/server/db";
import { fictionalListingsOn } from "@/lib/server/scoutDb";
import { getCurrentUser } from "@/lib/supabase/auth";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Underwrite: find a business to buy and take it to closing",
  description: "Private multi-user deal pipeline for buying a US small business: find listings, check the numbers (SBA financing, valuation, red flags), and work each deal from first look to closing.",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await getCurrentUser();
  let sample = false;
  if (user) {
    const [fictional, hasSample] = await Promise.all([fictionalListingsOn(), hasSampleDeals()]).catch(() => [false, false]);
    sample = fictional || hasSample;
  }
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <header className="sticky top-0 z-40 bg-ink-900 text-white print:hidden">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-500 text-sm font-black text-ink-900">U</span>
              Underwrite
            </Link>
            {user && <NavLinks />}
            {user?.email && <UserMenu email={user.email} />}
          </div>
        </header>
        {sample && (
          <div className="bg-amber-50 px-4 py-1.5 text-center text-xs text-amber-900 print:hidden">
            Sample data is loaded: the listings and deals marked <span className="rounded bg-amber-100 px-1 font-semibold">Sample</span> are fictional.{" "}
            <Link href="/settings" className="font-semibold underline">Remove sample data</Link>
          </div>
        )}
        <main className="mx-auto max-w-7xl px-4 py-8 print:p-0 sm:px-6">{children}</main>
        <footer className="mx-auto max-w-7xl px-4 pb-10 pt-4 text-xs text-slate-400 print:hidden sm:px-6">
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <span>Underwrite is analysis software, not financial, legal or lending advice. SBA rules modelled as of Nov 2026 (SOP 50 10 8.1); confirm with your lender. Your deals and buy box are private to your account.</span>
            {user && (
              <>
                <Link href="/settings" className="hover:text-slate-600">Settings &amp; data</Link>
                <Link href="/learn" className="hover:text-slate-600">Learn</Link>
              </>
            )}
          </div>
        </footer>
      </body>
    </html>
  );
}
