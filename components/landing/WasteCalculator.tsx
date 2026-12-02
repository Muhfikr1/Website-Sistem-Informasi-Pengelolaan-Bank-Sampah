"use client";

import { useState } from "react";
import Link from "next/link";
import { formatRupiah } from "@/lib/ui-format";

export interface CalculatorCategory {
  id: string;
  code: string;
  name: string;
  unit: string;
  price: number;
}

interface WasteCalculatorProps {
  items: CalculatorCategory[];
}

export default function WasteCalculator({ items }: WasteCalculatorProps) {
  const [selectedId, setSelectedId] = useState<string>(items[0]?.id ?? "");
  const [weightKg, setWeightKg] = useState<number>(5);

  const activeItem = items.find((item) => item.id === selectedId) ?? items[0] ?? null;
  const safeWeight = Number.isFinite(weightKg) && weightKg >= 0 ? weightKg : 0;
  const estimatedBalance = activeItem ? safeWeight * activeItem.price : 0;

  const handleWeightInput = (value: string) => {
    if (value === "") {
      setWeightKg(0);
      return;
    }
    const parsed = Number.parseFloat(value);
    if (!Number.isNaN(parsed)) {
      setWeightKg(Math.min(Math.max(parsed, 0), 1000));
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-none sm:p-7">
      <div className="border-b border-slate-200/90 pb-4">
        <h2 className="text-lg font-bold tracking-tight text-[#18181B]">
          Simulasi Kalkulator Setoran
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">Hitung estimasi saldo dari harga aktif</p>
      </div>

      {!activeItem ? (
        <div className="mt-6 rounded-xl border border-dashed border-slate-200/90 bg-[#F6F8F7] p-6 text-center">
          <p className="text-sm font-medium text-slate-700">
            Data kategori sampah belum tersedia untuk simulasi.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Kalkulator akan aktif otomatis setelah admin menambahkan jenis sampah.
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          {/* Pilih Jenis Sampah */}
          <div>
            <label
              htmlFor="calc-waste-category"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Jenis Sampah
            </label>
            <select
              id="calc-waste-category"
              value={activeItem.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-200/90 bg-[#F6F8F7] px-3.5 py-2.5 text-sm font-semibold text-[#18181B] transition-colors hover:border-slate-300 focus:border-[#0D4A3E] focus:bg-white focus:outline-none"
            >
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  [{item.code}] {item.name} — {formatRupiah(item.price)}/{item.unit}
                </option>
              ))}
            </select>
          </div>

          {/* Input & Slider Berat */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="calc-weight-input"
                className="text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                Perkiraan Berat ({activeItem.unit})
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="calc-weight-input"
                  type="number"
                  min={0.5}
                  max={1000}
                  step={0.5}
                  value={weightKg}
                  onChange={(e) => handleWeightInput(e.target.value)}
                  className="w-20 rounded-lg border border-slate-200/90 bg-[#F6F8F7] px-2.5 py-1 text-right text-sm font-semibold tabular-nums text-[#18181B] focus:border-[#0D4A3E] focus:bg-white focus:outline-none"
                />
                <span className="text-xs font-medium text-slate-500">
                  {activeItem.unit}
                </span>
              </div>
            </div>

            <div className="mt-3">
              <label htmlFor="calc-weight-slider" className="sr-only">
                Geser berat sampah dalam {activeItem.unit}
              </label>
              <input
                id="calc-weight-slider"
                type="range"
                min={0.5}
                max={50}
                step={0.5}
                value={Math.min(safeWeight, 50)}
                onChange={(e) => setWeightKg(Number.parseFloat(e.target.value))}
                className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-[#0D4A3E]"
              />
              <div className="mt-1.5 flex justify-between text-[11px] font-medium tabular-nums text-slate-400">
                <span>0.5 {activeItem.unit}</span>
                <span>25 {activeItem.unit}</span>
                <span>50+ {activeItem.unit}</span>
              </div>
            </div>
          </div>

          {/* Hasil Estimasi (Sorotan Fresh Lime Ekonomi/Saldo) */}
          <div className="rounded-xl border border-[#A3E635] bg-[#BEF264] p-4 text-[#1A2E05]">
            <div className="flex items-center justify-between text-xs font-medium text-[#1A2E05]/80">
              <span>Harga Satuan ({activeItem.code})</span>
              <span className="font-semibold tabular-nums text-[#1A2E05]">
                {formatRupiah(activeItem.price)} / {activeItem.unit}
              </span>
            </div>
            <div className="mt-3 flex items-baseline justify-between border-t border-[#1A2E05]/15 pt-3">
              <span className="text-xs font-bold uppercase tracking-wider text-[#1A2E05]">
                Estimasi Saldo
              </span>
              <span className="font-display text-2xl font-bold tracking-tight tabular-nums text-[#1A2E05] sm:text-3xl">
                {formatRupiah(estimatedBalance)}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1 text-xs text-slate-500">
            <span>Nilai final dihitung saat penimbangan oleh petugas.</span>
            <Link
              href="/register"
              className="shrink-0 font-semibold text-[#0D4A3E] underline-offset-4 hover:underline"
            >
              Mulai Setor
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
