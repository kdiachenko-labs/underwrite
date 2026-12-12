import Link from "next/link";
import { mainSearch } from "@/lib/server/scoutDb";
import { cx } from "../ui";

/** Tabs across the Find deals pages. */
export async function FindNav({ active }: { active: "search" | "matches" | "add" | "searches" }) {
  const main = await mainSearch();
  const tabs = [
    { key: "search", label: "Live search", href: "/scout/search" },
    { key: "matches", label: "Matches", href: main ? `/scout/${main.id}` : "/scout/searches" },
    { key: "add", label: "Add listings", href: "/scout/sources" },
    { key: "searches", label: "Saved filters", href: "/scout/searches" },
  ] as const;
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Find deals</h1>
      <p className="mt-1 text-sm text-slate-600">
        Search live broker websites and public state registries for retiring-owner opportunities, or screen broker emails and CSVs against your buy box.
      </p>
      <nav className="mt-3 flex flex-wrap gap-1 border-b border-slate-200">
        {tabs.map((t) => (
          <Link key={t.key} href={t.href} className={cx("-mb-px border-b-2 px-3 py-2 text-sm font-medium", t.key === active ? "border-brand-600 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800")}>
            {t.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
