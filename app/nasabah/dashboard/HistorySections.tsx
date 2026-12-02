"use client";

import { useState } from "react";
import { ChevronRight, PackageOpen, X } from "lucide-react";
import { formatRupiah } from "@/lib/ui-format";
import type { DepositRow, MutationRow, Paginated } from "@/lib/nasabah-queries";
import Modal from "@/components/ui/Modal";
import Pagination from "./Pagination";

type Keep = Record<string, string | number | undefined>;

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatKg(value: number) {
  return value.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function DepositHistory({ data, keep }: { data: Paginated<DepositRow>; keep: Keep }) {
  const [selectedDeposit, setSelectedDeposit] = useState<DepositRow | null>(null);

  return (
    <section
      aria-labelledby="deposit-history"
      className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-none"
    >
      <div className="mb-4 flex flex-col justify-between gap-1 sm:flex-row sm:items-center">
        <div>
          <h2 id="deposit-history" className="text-lg font-bold text-[#18181B]">
            Riwayat Setoran Sampah
          </h2>
          <p className="text-xs text-slate-500">
            Harga per kg adalah harga yang dikunci saat setoran terjadi. Klik baris untuk melihat rincian.
          </p>
        </div>
        {data.items.length > 0 && (
          <span className="text-xs font-medium tabular-nums text-slate-500">
            Menampilkan {data.items.length} transaksi
          </span>
        )}
      </div>

      {data.items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200/90 bg-[#F6F8F7] px-6 py-10 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-[#0D4A3E]">
            <PackageOpen className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-[#18181B]">
            Belum ada transaksi setoran pada periode ini
          </p>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">
            Saat Anda membawa sampah terpilah ke lokasi Bank Sampah, petugas akan menimbang dan
            mencatat transaksi. Saldo akan otomatis bertambah dan muncul di daftar ini.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-200/90 overflow-hidden rounded-xl border border-slate-200/90">
          {data.items.map((d) => (
            <li key={d.id}>
              <button
                type="button"
                onClick={() => setSelectedDeposit(d)}
                className="flex w-full items-center justify-between gap-4 bg-white px-4 py-3.5 text-left transition-colors hover:bg-[#F6F8F7]"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold tabular-nums text-[#18181B]">
                      {d.transactionCode}
                    </span>
                    <span className="rounded-md border border-slate-200/90 bg-[#F6F8F7] px-2 py-0.5 text-[11px] font-medium tabular-nums text-slate-600">
                      {d.items.length} jenis
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {formatDateTime(d.date)} ·{" "}
                    <span className="font-medium tabular-nums text-slate-700">
                      {formatKg(d.totalWeightKg)} kg
                    </span>
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <span className="text-sm font-bold tabular-nums text-[#0D4A3E]">
                    + {formatRupiah(d.totalAmount)}
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Pagination pageParam="dpage" page={data.page} totalPages={data.totalPages} keep={keep} />

      {selectedDeposit && (
        <Modal
          labelledBy="deposit-detail-title"
          onClose={() => setSelectedDeposit(null)}
          className="max-w-xl"
        >
          <div className="p-6">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200/90 pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#0D4A3E]">
                  Rincian Transaksi Setoran
                </p>
                <h3
                  id="deposit-detail-title"
                  className="mt-1 text-lg font-bold tabular-nums text-[#18181B]"
                >
                  {selectedDeposit.transactionCode}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {formatDateTime(selectedDeposit.date)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDeposit(null)}
                aria-label="Tutup rincian setoran"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-slate-200/90 bg-[#F6F8F7] p-4">
              <div>
                <p className="text-xs text-slate-500">Total Berat</p>
                <p className="mt-0.5 text-base font-bold tabular-nums text-[#18181B]">
                  {formatKg(selectedDeposit.totalWeightKg)} kg
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Total Diterima</p>
                <p className="mt-0.5 text-base font-bold tabular-nums text-[#0D4A3E]">
                  + {formatRupiah(selectedDeposit.totalAmount)}
                </p>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200/90">
              <table className="w-full text-left text-xs">
                <caption className="sr-only">
                  Rincian item setoran {selectedDeposit.transactionCode}
                </caption>
                <thead className="border-b border-slate-200/90 bg-slate-100/70 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  <tr>
                    <th scope="col" className="px-3.5 py-2.5">
                      Jenis Sampah
                    </th>
                    <th scope="col" className="px-3.5 py-2.5 text-right">
                      Berat
                    </th>
                    <th scope="col" className="px-3.5 py-2.5 text-right">
                      Harga/kg
                    </th>
                    <th scope="col" className="px-3.5 py-2.5 text-right">
                      Subtotal
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/90">
                  {selectedDeposit.items.map((item, idx) => (
                    <tr key={idx}>
                      <td className="px-3.5 py-2.5 font-medium text-[#18181B]">{item.name}</td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-700">
                        {formatKg(item.weightKg)} kg
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-700">
                        {formatRupiah(item.priceSnapshot)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-semibold tabular-nums text-[#18181B]">
                        {formatRupiah(item.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedDeposit(null)}
                className="rounded-lg bg-[#0D4A3E] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#09362D]"
              >
                Tutup
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}

const REFERENCE_LABEL: Record<string, string> = {
  DEPOSIT: "Setoran sampah",
  WITHDRAWAL: "Penarikan saldo",
};

export function MutationHistory({ data, keep }: { data: Paginated<MutationRow>; keep: Keep }) {
  return (
    <section
      aria-labelledby="mutation-history"
      className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-none"
    >
      <h2 id="mutation-history" className="text-lg font-bold text-[#18181B]">
        Riwayat Mutasi Saldo
      </h2>
      <p className="mb-4 text-xs text-slate-500">
        Catatan setiap saldo bertambah (kredit) atau berkurang (debit).
      </p>

      {data.items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200/90 bg-[#F6F8F7] p-6 text-center text-sm text-slate-500">
          Belum ada mutasi saldo pada rentang tanggal ini.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200/90">
          <table className="w-full text-left text-xs">
            <caption className="sr-only">Daftar mutasi saldo</caption>
            <thead className="border-b border-slate-200/90 bg-slate-100/70 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-2.5">
                  Waktu
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Keterangan
                </th>
                <th scope="col" className="px-4 py-2.5 text-right">
                  Jumlah
                </th>
                <th scope="col" className="px-4 py-2.5 text-right">
                  Saldo setelahnya
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/90">
              {data.items.map((m) => (
                <tr key={m.id} className="transition-colors hover:bg-[#F6F8F7]">
                  <td className="px-4 py-2.5 text-slate-600">{formatDateTime(m.date)}</td>
                  <td className="px-4 py-2.5 font-medium text-[#18181B]">
                    {REFERENCE_LABEL[m.referenceType] ?? m.referenceType}
                  </td>
                  <td
                    className={`px-4 py-2.5 text-right font-semibold tabular-nums ${
                      m.type === "CREDIT" ? "text-[#0D4A3E]" : "text-rose-700"
                    }`}
                  >
                    {m.type === "CREDIT" ? "+" : "−"} {formatRupiah(m.amount)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-[#18181B]">
                    {formatRupiah(m.balanceAfter)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination pageParam="mpage" page={data.page} totalPages={data.totalPages} keep={keep} />
    </section>
  );
}
