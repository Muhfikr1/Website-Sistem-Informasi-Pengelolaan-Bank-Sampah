import Link from "next/link";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatRupiah } from "@/lib/ui-format";
import EmptyState from "@/components/ui/EmptyState";
import { PackagePlus } from "lucide-react";

export const metadata = { title: "Catat Setoran" };
export const dynamic = "force-dynamic";

export default async function PetugasDepositsPage() {
  const session = await getSession();
  const deposits = await prisma.deposit.findMany({
    where: { petugas_id: session!.id },
    orderBy: { deposit_date: "desc" },
    take: 20,
    include: { nasabah: { select: { name: true } } },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#18181B]">
            Layanan Penimbangan &amp; Setoran Sampah
          </h1>
          <p className="mt-1 text-sm text-slate-500">20 setoran terakhir yang Anda catat.</p>
        </div>
        <Link
          href="/petugas/deposits/create"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#155E3D] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F462D]"
        >
          <PackagePlus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Catat Setoran</span>
        </Link>
      </div>

      {deposits.length === 0 ? (
        <EmptyState
          title="Belum ada setoran"
          description="Setoran yang Anda catat akan muncul di sini."
          icon={PackagePlus}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-none">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <caption className="sr-only">Daftar 20 setoran terakhir yang dicatat petugas</caption>
              <thead className="border-b border-slate-200/90 bg-slate-100/70 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <tr>
                  <th scope="col" className="px-5 py-3.5">Kode Transaksi</th>
                  <th scope="col" className="px-5 py-3.5">Nasabah</th>
                  <th scope="col" className="px-5 py-3.5 text-right">Total Berat</th>
                  <th scope="col" className="px-5 py-3.5 text-right">Total Nilai</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/90">
                {deposits.map((d) => (
                  <tr key={d.id} className="transition-colors hover:bg-stone-50/70">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-stone-700">
                      {d.transaction_code}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-[#18181B]">
                      {d.nasabah.name}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-sm font-semibold tabular-nums text-stone-700">
                      {d.total_weight_kg.toString()} kg
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-sm font-bold tabular-nums text-amber-900">
                      {formatRupiah(Number(d.total_amount))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}