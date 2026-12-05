"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Today" },
  { href: "/scout", label: "Find deals" },
  { href: "/check", label: "Check a deal" },
  { href: "/deals", label: "Pipeline" },
  { href: "/buy-box", label: "My buy box" },
  { href: "/learn", label: "Learn" },
];

export function NavLinks() {
  const path = usePathname();
  if (path === "/start") return null;
  return (
    <nav className="-mx-1 flex items-center gap-1 overflow-x-auto">
      {LINKS.map((l) => {
        const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
        return (
          <Link key={l.href} href={l.href} className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm transition ${active ? "bg-white/15 text-white" : "text-slate-300 hover:bg-white/10 hover:text-white"}`}>
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
