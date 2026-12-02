import Image from "next/image";
import Link from "next/link";
import { ArrowRight, LogIn, UserPlus } from "lucide-react";
import { getSession } from "@/lib/auth";
import { siteConfig } from "@/lib/site-config";

const ANCHORS = [
  { label: "Jenis & Harga", href: "/#katalog" },
  { label: "Prosedur", href: "/#prosedur" },
  { label: "Jadwal", href: "/#jadwal" },
  { label: "Lokasi", href: "/#lokasi" },
];

const DASHBOARD_BY_ROLE = {
  nasabah: "/nasabah/dashboard",
  petugas: "/petugas/deposits",
  admin: "/admin/waste-categories",
} as const;

/** Navbar halaman publik. Tombol kanan berubah tergantung status login. */
export default async function PublicNavbar() {
  const session = await getSession();

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/90 bg-[#F6F8F7]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-3" aria-label={`${siteConfig.name} - Beranda`}>
          <Image
            src="/logo-ecobank-icon.png"
            alt={`Logo ${siteConfig.name}`}
            width={40}
            height={40}
            className="h-10 w-10 object-contain"
            priority
          />
          <span className="hidden sm:block">
            <span className="font-brand block text-base font-bold tracking-tight text-[#18181B]">
              {siteConfig.name}
            </span>
            <span className="block text-[11px] font-medium text-slate-500">
              {siteConfig.tagline}
            </span>
          </span>
        </Link>

        <nav aria-label="Navigasi utama" className="hidden items-center gap-1 md:flex">
          {ANCHORS.map((a) => (
            <Link
              key={a.href}
              href={a.href}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-[#0D4A3E]/10 hover:text-[#0D4A3E]"
            >
              {a.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {session ? (
            <Link
              href={DASHBOARD_BY_ROLE[session.role]}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0D4A3E] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#09362D]"
            >
              <span>Buka Dashboard</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-3.5 py-2 text-sm font-semibold text-[#18181B] transition-colors hover:bg-slate-100"
              >
                <LogIn className="h-4 w-4 text-slate-600" strokeWidth={1.75} aria-hidden="true" />
                <span>Masuk</span>
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D4A3E] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#09362D]"
              >
                <UserPlus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Daftar Nasabah</span>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
