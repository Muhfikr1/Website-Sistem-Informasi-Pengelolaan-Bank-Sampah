import { formatRupiah } from "@/lib/ui-format";
import type { DepositRow, MutationRow, Paginated } from "@/lib/nasabah-queries";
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
  return (
    <section aria-labelledby="deposit-history" className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-none">
      <h2 id="deposit-history" className="text-lg font-bold text-[#18181B]">Riwayat Setoran Sampah</h2>
      <p className="mb-4 text-xs text-slate-500">
        Harga per kg adalah harga yang dikunci saat setoran terjadi, bukan harga hari ini.
      </p>

      {data.items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200/90 p-6 text-center text-sm text-slate-500">
          Belum ada setoran pada rentang tanggal ini.
        </p>
      ) : (
        <ul className="space-y-3">
          {data.items.map((d) => (
            <li key={d.id} className="rounded-xl border border-slate-200/90 bg-[#F8F7F4]/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-xs font-semibold text-stone-700">{d.transactionCode}</p>
                  <p className="text-xs text-slate-500">{formatDateTime(d.date)}</p>
                </div>
                <p className="font-mono text-sm font-bold tabular-nums text-[#155E3D]">+ {formatRupiah(d.totalAmount)}</p>
              </div>
              <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200/90 bg-white">
                <table className="w-full text-left text-xs">
                  <caption className="sr-only">Rincian setoran {d.transactionCode}</caption>
                  <thead className="border-b border-slate-200/90 bg-slate-100/70 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    <tr>
                      <th scope="col" className="px-3 py-2">Jenis</th>
                      <th scope="col" className="px-3 py-2">Berat</th>
                      <th scope="col" className="px-3 py-2">Harga/kg (terkunci)</th>
                      <th scope="col" className="px-3 py-2 text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/90">
                    {d.items.map((i, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2 font-medium text-[#18181B]">{i.name}</td>
                        <td className="px-3 py-2 font-mono tabular-nums text-stone-700">{formatKg(i.weightKg)} kg</td>
                        <td className="px-3 py-2 font-mono tabular-nums text-stone-700">{formatRupiah(i.priceSnapshot)}</td>
                        <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums text-[#18181B]">{formatRupiah(i.subtotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-right font-mono text-xs tabular-nums text-slate-500">Total berat {formatKg(d.totalWeightKg)} kg</p>
            </li>
          ))}
        </ul>
      )}
      <Pagination pageParam="dpage" page={data.page} totalPages={data.totalPages} keep={keep} />
    </section>
  );
}

const REFERENCE_LABEL: Record<string, string> = {
  DEPOSIT: "Setoran sampah",
  WITHDRAWAL: "Penarikan saldo",
};

export function MutationHistory({ data, keep }: { data: Paginated<MutationRow>; keep: Keep }) {
  return (
    <section aria-labelledby="mutation-history" className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-none">
      <h2 id="mutation-history" className="text-lg font-bold text-[#18181B]">Riwayat Mutasi Saldo</h2>
      <p className="mb-4 text-xs text-slate-500">Catatan setiap saldo bertambah (kredit) atau berkurang (debit).</p>

      {data.items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200/90 p-6 text-center text-sm text-slate-500">
          Belum ada mutasi saldo pada rentang tanggal ini.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200/90">
          <table className="w-full text-left text-xs">
            <caption className="sr-only">Daftar mutasi saldo</caption>
            <thead className="border-b border-slate-200/90 bg-slate-100/70 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-2.5">Waktu</th>
                <th scope="col" className="px-4 py-2.5">Keterangan</th>
                <th scope="col" className="px-4 py-2.5 text-right">Jumlah</th>
                <th scope="col" className="px-4 py-2.5 text-right">Saldo setelahnya</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/90">
              {data.items.map((m) => (
                <tr key={m.id} className="hover:bg-stone-50/70">
                  <td className="px-4 py-2.5 text-slate-600">{formatDateTime(m.date)}</td>
                  <td className="px-4 py-2.5 font-medium text-[#18181B]">{REFERENCE_LABEL[m.referenceType] ?? m.referenceType}</td>
                  <td className={`px-4 py-2.5 text-right font-mono font-semibold tabular-nums ${m.type === "CREDIT" ? "text-[#155E3D]" : "text-red-700"}`}>
                    {m.type === "CREDIT" ? "+" : "−"} {formatRupiah(m.amount)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-[#18181B]">{formatRupiah(m.balanceAfter)}</td>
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