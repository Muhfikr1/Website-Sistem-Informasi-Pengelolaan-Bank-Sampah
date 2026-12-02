import Link from "next/link";
import { Wallet, Scale, FileText, ExternalLink, Lock, Calendar, ArrowRight } from "lucide-react";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatRupiah } from "@/lib/ui-format";
import { dashboardQuerySchema, toDateRange } from "@/lib/validation/history";
import { getDashboardSummary, getDepositHistory, getMutationHistory } from "@/lib/nasabah-queries";
import { DepositHistory, MutationHistory } from "./HistorySections";
import DateFilterBar from "./DateFilterBar";
import DocumentsSummaryCard from "./DocumentsSummaryCard";

export const metadata = { title: "Dashboard Nasabah" };
export const dynamic = "force-dynamic";

export default async function NasabahDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getSession();
  const raw = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

  const query = dashboardQuerySchema.parse({
    from: first(raw.from),
    to: first(raw.to),
    dpage: first(raw.dpage),
    mpage: first(raw.mpage),
  });
  const { range, error: dateError } = toDateRange(query.from, query.to);
  const keep = dateError ? {} : { from: query.from, to: query.to };

  const userId = session!.id;
  const [summary, deposits, mutations, documents] = await Promise.all([
    getDashboardSummary(userId),
    getDepositHistory(userId, query.dpage, range),
    getMutationHistory(userId, query.mpage, range),
    prisma.userDocument.findMany({ where: { user_id: userId }, orderBy: { created_at: "desc" } }),
  ]);

  const docSummaries = documents.map((doc) => ({
    id: doc.id,
    originalName: doc.original_name,
    documentType: doc.document_type,
    mimeType: doc.mime_type,
    createdAtIso: doc.created_at.toISOString(),
  }));

  return (
    <div className="space-y-6">
      {/* Header Sambutan */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#18181B] sm:text-3xl">
          Selamat Datang, {session?.name}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Pantau saldo, riwayat setoran sampah, dan pengajuan penarikan dana Anda.
        </p>
      </div>

      {/* Ringkasan Asimetris & Berhirarki */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Kolom Kiri Dominan: Kartu Utama Saldo Aktif */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#0D4A3E] bg-[#0D4A3E] p-6 text-white shadow-none sm:p-7 lg:col-span-7">
          <div>
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-100/80">
                <Wallet className="h-4 w-4 text-[#BEF264]" strokeWidth={1.75} aria-hidden="true" />
                Saldo Aktif
              </span>
              <span className="rounded-md border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-50">
                Tabungan Sampah
              </span>
            </div>

            <p className="font-display mt-4 text-3xl font-bold tracking-tight tabular-nums text-white sm:text-4xl">
              {formatRupiah(summary.balance)}
            </p>
          </div>

          <div className="mt-6 flex flex-col justify-between gap-4 border-t border-white/15 pt-4 sm:flex-row sm:items-center">
            <div className="text-xs text-emerald-100/85">
              <p>
                Dapat ditarik:{" "}
                <strong className="font-semibold tabular-nums text-white">
                  {formatRupiah(summary.effectiveBalance)}
                </strong>
              </p>
              {summary.pendingWithdrawals > 0 && (
                <p className="mt-0.5 tabular-nums text-amber-200">
                  Menunggu persetujuan: {formatRupiah(summary.pendingWithdrawals)}
                </p>
              )}
            </div>

            <Link
              href="/nasabah/withdrawals"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#BEF264] px-5 py-2.5 text-sm font-bold text-[#1A2E05] transition-colors hover:bg-[#d4f98a]"
            >
              <span>Ajukan Penarikan</span>
              <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Kolom Kanan: Total Berat Sampah & Dokumen Pribadi Interaktif */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
          <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-none">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <Scale className="h-4 w-4 text-[#0284C7]" strokeWidth={1.75} aria-hidden="true" />
              <span>Total Berat Sampah</span>
            </div>
            <p className="font-display mt-3 text-2xl font-bold tabular-nums text-[#18181B]">
              {summary.totalWeightKg.toLocaleString("id-ID", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{" "}
              kg
            </p>
            <p className="mt-1 text-xs tabular-nums text-slate-500">
              Dari {summary.depositCount} kali setoran tercatat
            </p>
          </div>

          <DocumentsSummaryCard documents={docSummaries} />
        </div>
      </div>

      {/* Filter Waktu Cepat + Manual */}
      <DateFilterBar from={query.from} to={query.to} dateError={dateError} />

      <DepositHistory data={deposits} keep={{ ...keep, mpage: mutations.page }} />
      <MutationHistory data={mutations} keep={{ ...keep, dpage: deposits.page }} />

      {/* Section: Dokumen Pribadi Terproteksi */}
      <section
        id="dokumen-pribadi"
        aria-labelledby="dokumen-pribadi-title"
        className="scroll-mt-20 rounded-xl border border-slate-200/90 bg-white p-6 shadow-none sm:p-8"
      >
        <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="mb-1 flex items-center gap-2">
              <Lock className="h-5 w-5 text-[#0D4A3E]" strokeWidth={1.75} aria-hidden="true" />
              <h2 id="dokumen-pribadi-title" className="text-lg font-bold text-[#18181B]">
                Daftar Berkas &amp; Dokumen Pribadi Terproteksi
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              Hanya dapat dibuka oleh pemilik akun yang bersangkutan atau Administrator sistem.
            </p>
          </div>
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-[#F6F8F7] px-3 py-1.5 text-xs font-medium text-slate-600">
            <span>Total Berkas:</span>
            <strong className="font-semibold tabular-nums text-[#18181B]">
              {documents.length}
            </strong>
          </div>
        </div>

        {documents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200/90 bg-[#F6F8F7] p-8 text-center text-slate-500">
            <FileText className="mx-auto mb-2 h-8 w-8 text-slate-400" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-700">Belum ada dokumen yang terdaftar.</p>
            <p className="mt-1 text-xs text-slate-500">
              Dokumen KTP atau berkas pendaftaran akan muncul di sini setelah Anda registrasi.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-col items-start justify-between gap-4 rounded-xl border border-slate-200/90 bg-[#F6F8F7] p-4 transition-colors hover:border-slate-300 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg border border-slate-200/90 bg-white text-[#0D4A3E]">
                    <FileText className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#18181B]">
                        {doc.original_name}
                      </span>
                      <span className="rounded-md border border-slate-200/90 bg-white px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-700">
                        {doc.document_type}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        {new Date(doc.created_at).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                      <span>•</span>
                      <span>{doc.mime_type}</span>
                    </div>
                  </div>
                </div>

                <Link
                  href={`/documents/${doc.id}/view`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0D4A3E] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#09362D]"
                >
                  <span>Lihat Berkas Saya</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
