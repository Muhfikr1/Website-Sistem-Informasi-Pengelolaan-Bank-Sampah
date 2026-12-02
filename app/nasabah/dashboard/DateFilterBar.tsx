"use client";

import { useRouter } from "next/navigation";

interface DateFilterBarProps {
  from?: string;
  to?: string;
  dateError?: string | null;
}

function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function daysAgoIso(days: number): { from: string; to: string } {
  const today = new Date();
  const start = new Date(today);
  start.setDate(today.getDate() - days);
  return { from: toIsoDate(start), to: toIsoDate(today) };
}

export default function DateFilterBar({ from, to, dateError }: DateFilterBarProps) {
  const router = useRouter();

  const last7 = daysAgoIso(7);
  const last30 = daysAgoIso(30);

  const isAllActive = !from && !to;
  const is7Active = from === last7.from && to === last7.to;
  const is30Active = from === last30.from && to === last30.to;

  const applyPreset = (range: { from?: string; to?: string }) => {
    if (!range.from && !range.to) {
      router.push("/nasabah/dashboard");
      return;
    }
    const params = new URLSearchParams();
    if (range.from) params.set("from", range.from);
    if (range.to) params.set("to", range.to);
    router.push(`/nasabah/dashboard?${params.toString()}`);
  };

  return (
    <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-none sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        {/* Tombol Quick Preset */}
        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-slate-600">Rentang Cepat</span>
          <div role="group" aria-label="Filter rentang waktu cepat" className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={isAllActive}
              onClick={() => applyPreset({})}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                isAllActive
                  ? "border-[#0D4A3E] bg-[#0D4A3E] text-white"
                  : "border-slate-200/90 bg-[#F6F8F7] text-slate-700 hover:bg-slate-100"
              }`}
            >
              Semua
            </button>
            <button
              type="button"
              aria-pressed={is7Active}
              onClick={() => applyPreset(last7)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                is7Active
                  ? "border-[#0D4A3E] bg-[#0D4A3E] text-white"
                  : "border-slate-200/90 bg-[#F6F8F7] text-slate-700 hover:bg-slate-100"
              }`}
            >
              7 Hari Terakhir
            </button>
            <button
              type="button"
              aria-pressed={is30Active}
              onClick={() => applyPreset(last30)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                is30Active
                  ? "border-[#0D4A3E] bg-[#0D4A3E] text-white"
                  : "border-slate-200/90 bg-[#F6F8F7] text-slate-700 hover:bg-slate-100"
              }`}
            >
              30 Hari Terakhir
            </button>
          </div>
        </div>

        {/* Form Filter Tanggal Manual */}
        <form method="get" className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="from" className="mb-1 block text-xs font-semibold text-slate-600">
              Dari tanggal
            </label>
            <input
              id="from"
              name="from"
              type="date"
              defaultValue={from ?? ""}
              className="rounded-lg border border-slate-200/90 bg-[#F6F8F7] px-3 py-1.5 text-sm text-[#18181B]"
            />
          </div>
          <div>
            <label htmlFor="to" className="mb-1 block text-xs font-semibold text-slate-600">
              Sampai tanggal
            </label>
            <input
              id="to"
              name="to"
              type="date"
              defaultValue={to ?? ""}
              className="rounded-lg border border-slate-200/90 bg-[#F6F8F7] px-3 py-1.5 text-sm text-[#18181B]"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-[#0D4A3E] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#09362D]"
          >
            Terapkan filter
          </button>
          <button
            type="button"
            onClick={() => router.push("/nasabah/dashboard")}
            className="rounded-lg border border-slate-200/90 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
          >
            Reset
          </button>
        </form>
      </div>

      {dateError && (
        <p role="alert" className="mt-3 text-xs font-medium text-rose-700">
          {dateError}
        </p>
      )}
    </div>
  );
}
