"use client";

import { useState } from "react";
import Link from "next/link";
import { ExternalLink, FileText, X } from "lucide-react";
import Modal from "@/components/ui/Modal";

export interface NasabahDocSummary {
  id: string;
  originalName: string;
  documentType: string;
  mimeType: string;
  createdAtIso: string;
}

export default function DocumentsSummaryCard({
  documents,
}: {
  documents: NasabahDocSummary[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full rounded-xl border border-slate-200/90 bg-white p-5 text-left shadow-none transition-colors hover:border-[#0D4A3E]/40 hover:bg-slate-50/70"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <FileText className="h-4 w-4 text-[#D97706]" strokeWidth={1.75} aria-hidden="true" />
            <span>Dokumen Pribadi</span>
          </div>
          <span className="text-xs font-semibold text-[#0D4A3E]">
            {documents.length > 0 ? "Lihat berkas →" : "Detail →"}
          </span>
        </div>
        <p className="font-display mt-3 text-2xl font-bold tabular-nums text-[#18181B]">
          {documents.length}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {documents.length > 0
            ? "Klik untuk pratinjau & buka berkas terproteksi"
            : "Belum ada berkas terunggah"}
        </p>
      </button>

      {open && (
        <Modal labelledBy="docs-preview-title" onClose={() => setOpen(false)} className="max-w-lg">
          <div className="p-6">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200/90 pb-4">
              <div>
                <h3 id="docs-preview-title" className="text-lg font-bold text-[#18181B]">
                  Dokumen Pribadi Anda
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Berkas hanya dapat diakses oleh Anda atau Administrator.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup daftar dokumen"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {documents.length === 0 ? (
              <div className="mt-5 rounded-xl border border-dashed border-slate-200/90 bg-[#F6F8F7] p-6 text-center">
                <p className="text-sm font-medium text-slate-700">
                  Belum ada dokumen yang terdaftar.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Dokumen KTP atau berkas pendaftaran akan tampil di sini setelah Anda mengunggahnya.
                </p>
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-slate-200/90 rounded-xl border border-slate-200/90 bg-[#F6F8F7]">
                {documents.map((doc) => (
                  <li
                    key={doc.id}
                    className="flex items-center justify-between gap-3 p-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#18181B]">
                        {doc.originalName}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {doc.documentType} ·{" "}
                        {new Date(doc.createdAtIso).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                    <Link
                      href={`/documents/${doc.id}/view`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0D4A3E] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#09362D]"
                    >
                      <span>Buka</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-slate-200/90 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
              >
                Tutup
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
