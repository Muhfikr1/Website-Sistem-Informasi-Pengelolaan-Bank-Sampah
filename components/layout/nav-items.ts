import {
  Banknote,
  FolderKanban,
  BarChart3,
  Leaf,
  PackagePlus,
  UserCircle,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type Role = "nasabah" | "petugas" | "admin";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: Record<Role, NavItem[]> = {
  admin: [
    { label: "Jenis & Harga Sampah", href: "/admin/waste-categories", icon: FolderKanban },
    { label: "Kelola Nasabah", href: "/admin/users", icon: Users },
    { label: "Penarikan Saldo", href: "/admin/withdrawals", icon: Banknote },
    { label: "Laporan Rekap", href: "/admin/reports", icon: BarChart3 },
  ],
  petugas: [
    { label: "Catat Setoran", href: "/petugas/deposits", icon: PackagePlus },
    { label: "Profil & CV", href: "/petugas/profile", icon: UserCircle },
  ],
  nasabah: [
    { label: "Dashboard", href: "/nasabah/dashboard", icon: Leaf },
    { label: "Penarikan Saldo", href: "/nasabah/withdrawals", icon: Wallet },
  ],
};

export const ROLE_META: Record<
  Role,
  { title: string; badgeLabel: string; badgeClass: string; groupLabel: string }
> = {
  admin: {
    title: "Panel Administrator",
    badgeLabel: "Admin",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-900",
    groupLabel: "Manajemen Sistem",
  },
  petugas: {
    title: "Portal Petugas",
    badgeLabel: "Petugas",
    badgeClass: "border-sky-200 bg-sky-50 text-sky-900",
    groupLabel: "Operasional Lapangan",
  },
  nasabah: {
    title: "Portal Nasabah",
    badgeLabel: "Nasabah",
    badgeClass: "border-[#A3E635] bg-[#BEF264] text-[#1A2E05]",
    groupLabel: "Tabungan Sampah",
  },
};
