"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavLink = { href: string; label: string; count?: number };
export type NavGroup = { label?: string; links: NavLink[] };

export function AdminNav({ groups }: { groups: NavGroup[] }) {
  const path = usePathname();
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(`${href}/`));
  return (
    <nav className="a-nav">
      {groups.map((g, i) => (
        <div key={g.label ?? i} style={{ display: "contents" }}>
          {g.label && <div className="a-nav-group">{g.label}</div>}
          {g.links.map((l) => (
            <Link key={l.href} href={l.href} aria-current={active(l.href) ? "page" : undefined}>
              {l.label}
              {Boolean(l.count) && <span className="a-count">{l.count}</span>}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}
