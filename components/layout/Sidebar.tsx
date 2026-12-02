"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS, ROLE_META, type Role } from "./nav-items";

interface SidebarProps {
  role: Role;
  /** Dipanggil saat link diklik (dipakai untuk menutup drawer di HP). */
  onNavigate?: () => void;
}

export default function Sidebar({ role, onNavigate }: SidebarProps) {
  const pathname = usePathname();
  const items = NAV_ITEMS[role];
  const meta = ROLE_META[role];

  return (
    <nav aria-label={`Menu ${meta.title}`} className="flex flex-1 flex-col gap-1">
      <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        {meta.groupLabel}
      </p>
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 rounded-r-lg px-3 py-2.5 text-sm transition-colors ${active
              ? "border-l-2 border-[#0D4A3E] bg-[#0D4A3E]/10 font-semibold text-[#0D4A3E]"
              : "border-l-2 border-transparent font-medium text-slate-600 hover:bg-slate-100 hover:text-[#18181B]"
              }`}
          >
            <Icon className="h-4 w-4 flex-shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
