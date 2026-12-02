"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FolderKanban, Loader2, Pencil, Plus, Power, Search, Trash2, X } from "lucide-react";
import EmptyState from "@/components/ui/EmptyState";
import ErrorAlert from "@/components/ui/ErrorAlert";
import Modal from "@/components/ui/Modal";
import { formatRupiah } from "@/lib/ui-format";
import WasteCategoryFormDialog from "./WasteCategoryFormDialog";
import type { WasteCategoryRow } from "./types";

type FormState = { mode: "create" } | { mode: "edit"; item: WasteCategoryRow } | null;
type Notice = { type: "success" | "error"; text: string } | null;

function ConfirmDeleteDialog({
    item,
    busy,
    onCancel,
    onConfirm,
}: {
    item: WasteCategoryRow;
    busy: boolean;
    onCancel: () => void;
    onConfirm: () => void;
}) {
    return (
        <Modal labelledBy="delete-dialog-title" onClose={onCancel} disableClose={busy} initialFocusId="delete-cancel" className="max-w-md">
            <div className="p-6">
                <h2 id="delete-dialog-title" className="text-lg font-bold">Hapus jenis sampah?</h2>
                <p className="mt-2 text-sm text-neutral-600">
                    <strong>{item.code} - {item.name}</strong> akan dihapus permanen beserta fotonya. Tindakan ini tidak dapat dibatalkan.
                </p>
                <div className="mt-6 flex justify-end gap-3">
                    <button
                        id="delete-cancel"
                        type="button"
                        onClick={onCancel}
                        className="rounded-xl border border-neutral-300 px-4 py-2.5 text-sm font-semibold text-neutral-700 hover:bg-neutral-50"
                    >
                        Batal
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={busy}
                        className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                    >
                        {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                        Ya, Hapus
                    </button>
                </div>
            </div>
        </Modal>
    );
}

export default function WasteCategoryManager({ items }: { items: WasteCategoryRow[] }) {
    const router = useRouter();
    const [query, setQuery] = useState("");
    const [form, setForm] = useState<FormState>(null);
    const [deleting, setDeleting] = useState<WasteCategoryRow | null>(null);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [notice, setNotice] = useState<Notice>(null);

    const keyword = query.trim().toLowerCase();
    const visible = keyword
        ? items.filter((i) => i.code.toLowerCase().includes(keyword) || i.name.toLowerCase().includes(keyword))
        : items;

    async function readError(response: Response, fallback: string): Promise<string> {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        return data?.error ?? fallback;
    }

    async function toggleActive(item: WasteCategoryRow) {
        setBusyId(item.id);
        setNotice(null);
        try {
            const body = new FormData();
            body.set("is_active", String(!item.isActive));
            const response = await fetch(`/api/admin/waste-categories/${item.id}`, { method: "PATCH", body });
            if (!response.ok) {
                setNotice({ type: "error", text: await readError(response, "Gagal mengubah status.") });
                return;
            }
            setNotice({
                type: "success",
                text: `${item.code} sekarang ${item.isActive ? "nonaktif" : "aktif"}.`,
            });
            router.refresh();
        } catch {
            setNotice({ type: "error", text: "Tidak dapat terhubung ke server." });
        } finally {
            setBusyId(null);
        }
    }

    async function confirmDelete() {
        if (!deleting) return;
        const item = deleting;
        setBusyId(item.id);
        setNotice(null);
        try {
            const response = await fetch(`/api/admin/waste-categories/${item.id}`, { method: "DELETE" });
            if (!response.ok) {
                setNotice({ type: "error", text: await readError(response, "Gagal menghapus jenis sampah.") });
            } else {
                setNotice({ type: "success", text: `${item.code} berhasil dihapus.` });
                router.refresh();
            }
        } catch {
            setNotice({ type: "error", text: "Tidak dapat terhubung ke server." });
        } finally {
            setBusyId(null);
            setDeleting(null);
        }
    }

    const iconButton =
        "rounded-lg p-2 text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-40";

    return (
        <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative w-full sm:max-w-xs">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
                    <label htmlFor="cat-search" className="sr-only">Cari jenis sampah</label>
                    <input
                        id="cat-search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Cari kode atau nama…"
                        className="w-full rounded-xl border border-neutral-300 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                </div>
                <button
                    type="button"
                    onClick={() => {
                        setNotice(null);
                        setForm({ mode: "create" });
                    }}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#155E3D] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F462D]"
                >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Tambah Jenis
                </button>
            </div>

            {notice && (
                <div role="status" aria-live="polite">
                    {notice.type === "error" ? (
                        <ErrorAlert title="Tindakan gagal" message={notice.text} />
                    ) : (
                        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                            <CheckCircle2 className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
                            <span className="flex-1">{notice.text}</span>
                            <button type="button" onClick={() => setNotice(null)} aria-label="Tutup pesan" className="rounded p-1 hover:bg-emerald-100">
                                <X className="h-4 w-4" aria-hidden="true" />
                            </button>
                        </div>
                    )}
                </div>
            )}

            {items.length === 0 ? (
                <EmptyState
                    icon={FolderKanban}
                    title="Belum ada jenis sampah"
                    description="Tambahkan jenis sampah pertama agar tampil di katalog dan bisa dipilih petugas."
                />
            ) : visible.length === 0 ? (
                <EmptyState icon={Search} title="Tidak ada hasil" description={`Tidak ada jenis sampah yang cocok dengan "${query}".`} />
            ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200/90 bg-white shadow-none">
                    <table className="w-full min-w-[720px] text-left text-sm">
                        <caption className="sr-only">Daftar jenis sampah dan harga per kilogram</caption>
                        <thead className="border-b border-slate-200/90 bg-slate-100/70 text-xs font-semibold uppercase tracking-wider text-slate-600">
                            <tr>
                                <th scope="col" className="px-4 py-3">Foto</th>
                                <th scope="col" className="px-4 py-3">Kode</th>
                                <th scope="col" className="px-4 py-3">Nama</th>
                                <th scope="col" className="px-4 py-3">Harga / kg</th>
                                <th scope="col" className="px-4 py-3">Status</th>
                                <th scope="col" className="px-4 py-3">Dipakai</th>
                                <th scope="col" className="px-4 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/90">
                            {visible.map((item) => {
                                const busy = busyId === item.id;
                                return (
                                    <tr key={item.id} className={item.isActive ? "" : "bg-stone-50 text-slate-500"}>
                                        <td className="px-4 py-3">
                                            <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-lg border border-slate-200/90 bg-[#F8F7F4] text-stone-400">
                                                {item.imageUrl ? (
                                                    // eslint-disable-next-line @next/next/no-img-element
                                                    <img src={item.imageUrl} alt={`Foto ${item.name}`} loading="lazy" className="h-full w-full object-cover" />
                                                ) : (
                                                    <FolderKanban className="h-5 w-5" aria-hidden="true" />
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 font-mono text-xs text-slate-600">{item.code}</td>
                                        <td className="px-4 py-3 font-semibold text-[#18181B]">{item.name}</td>
                                        <td className="px-4 py-3 font-mono font-bold tabular-nums text-amber-900">{formatRupiah(item.price)}</td>
                                        <td className="px-4 py-3">
                                            <span
                                                className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${item.isActive ? "border-emerald-300 bg-emerald-100 text-emerald-900" : "border-stone-300 bg-stone-200 text-stone-700"
                                                    }`}
                                            >
                                                {item.isActive ? "Aktif" : "Nonaktif"}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-600">{item.usedCount} item</td>
                                        <td className="px-4 py-3">
                                            <div className="flex justify-end gap-1">
                                                {busy ? (
                                                    <Loader2 className="m-2 h-5 w-5 animate-spin text-neutral-400" aria-label="Memproses" />
                                                ) : (
                                                    <>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setNotice(null);
                                                                setForm({ mode: "edit", item });
                                                            }}
                                                            aria-label={`Ubah ${item.name}`}
                                                            title="Ubah"
                                                            className={iconButton}
                                                        >
                                                            <Pencil className="h-4 w-4" aria-hidden="true" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => toggleActive(item)}
                                                            aria-label={item.isActive ? `Nonaktifkan ${item.name}` : `Aktifkan ${item.name}`}
                                                            title={item.isActive ? "Nonaktifkan" : "Aktifkan"}
                                                            className={iconButton}
                                                        >
                                                            <Power className="h-4 w-4" aria-hidden="true" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setDeleting(item)}
                                                            disabled={item.usedCount > 0}
                                                            aria-label={`Hapus ${item.name}`}
                                                            title={item.usedCount > 0 ? "Sudah dipakai di setoran, nonaktifkan saja" : "Hapus"}
                                                            className={`${iconButton} hover:text-red-600`}
                                                        >
                                                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            {form && (
                <WasteCategoryFormDialog
                    mode={form.mode}
                    item={form.mode === "edit" ? form.item : undefined}
                    onClose={() => setForm(null)}
                    onSaved={(text) => {
                        setForm(null);
                        setNotice({ type: "success", text });
                        router.refresh();
                    }}
                />
            )}

            {deleting && (
                <ConfirmDeleteDialog
                    item={deleting}
                    busy={busyId === deleting.id}
                    onCancel={() => setDeleting(null)}
                    onConfirm={confirmDelete}
                />
            )}
        </div>
    );
}