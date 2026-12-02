"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import LogoutButton from "@/components/LogoutButton";
import PushToggle from "@/components/PushToggle";
import Sidebar from "./Sidebar";
import { ROLE_META, type Role } from "./nav-items";

interface DashboardShellProps {
  /** Peran pengguna yang sedang login; menentukan menu dan warna. */
  userRole: Role;
  userName: string;
  userEmail: string;
  children: ReactNode;
}

/**
 * Kerangka dashboard untuk 3 role: sidebar (desktop) / drawer (HP) + topbar + konten.
 * Semua halaman di /admin, /petugas, /nasabah otomatis memakai ini lewat layout.tsx.
 */
export default function DashboardShell({
  userRole,
  userName,
  userEmail,
  children,
}: DashboardShellProps) {
  const [open, setOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const meta = ROLE_META[userRole];

  /** Tutup drawer dan kembalikan fokus ke tombol pembuka (penting bagi pengguna keyboard). */
  function closeMenu() {
    setOpen(false);
    menuButtonRef.current?.focus();
  }

  // Saat drawer terbuka: fokus pindah ke tombol tutup, dan Esc menutup drawer
  useEffect(() => {
    if (!open) return;
    closeButtonRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const brand = (
    <div className="flex items-center gap-3">
      <Image
        src="/logo-ecobank-icon.png"
        alt="Logo EcoBank"
        width={40}
        height={40}
        className="h-10 w-10 object-contain"
        priority
      />
      <div>
        <span className="font-brand block text-sm font-bold tracking-tight text-[#18181B]">
          Bank Sampah
        </span>
        <span className="block text-[11px] font-medium text-slate-500">{meta.title}</span>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F8F7] text-[#18181B]">
      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200/90 bg-white p-4 lg:flex">
        <div className="mb-6 border-b border-slate-200/90 px-2 pb-4 pt-1">{brand}</div>
        <Sidebar role={userRole} />
        <div className="mt-auto border-t border-slate-200/90 px-2 pt-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-500">Peran Aktif</span>
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
            >
              {meta.badgeLabel}
            </span>
          </div>
        </div>
      </aside>

      {/* Drawer HP */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Tutup menu"
            tabIndex={-1}
            onClick={closeMenu}
            className="absolute inset-0 bg-black/40"
          />
          <aside
            id="mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Menu navigasi"
            className="absolute inset-y-0 left-0 flex w-72 flex-col border-r border-slate-200/90 bg-white p-4 shadow-xl"
          >
            <div className="mb-6 flex items-center justify-between border-b border-slate-200/90 px-2 pb-4 pt-1">
              {brand}
              <button
                ref={closeButtonRef}
                type="button"
                onClick={closeMenu}
                aria-label="Tutup menu"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <Sidebar role={userRole} onNavigate={() => setOpen(false)} />
            <div className="mt-auto border-t border-slate-200/90 px-2 pt-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-slate-500">Peran Aktif</span>
                <span
                  className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                >
                  {meta.badgeLabel}
                </span>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Area utama. `inert` saat drawer terbuka: Tab tidak bisa keluar dari drawer ke halaman di belakangnya */}
      <div className="lg:pl-64" inert={open}>
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200/90 bg-[#F6F8F7]/90 px-4 backdrop-blur-md sm:px-6">
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Buka menu"
            aria-expanded={open}
            aria-controls="mobile-drawer"
            className="rounded-lg p-2 text-slate-700 hover:bg-slate-200/60 lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="hidden items-center gap-2 lg:flex">
            <span
              className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
            >
              {meta.badgeLabel}
            </span>
            <span className="text-xs font-medium text-slate-500">{meta.title}</span>
          </div>
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="hidden flex-col text-right sm:flex">
              <span className="text-sm font-semibold text-[#18181B]">{userName}</span>
              <span className="text-xs text-slate-500">{userEmail}</span>
            </div>
            {userRole === "nasabah" && <PushToggle />}
            <LogoutButton />
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
