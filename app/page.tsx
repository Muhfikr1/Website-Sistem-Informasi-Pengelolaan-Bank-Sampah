import Link from "next/link";
import PublicNavbar from "@/components/layout/PublicNavbar";
import Footer from "@/components/layout/Footer";
import WasteCalculator from "@/components/landing/WasteCalculator";
import HeroEarthClientWrapper from "@/components/landing/HeroEarthClientWrapper";
import EmptyState from "@/components/ui/EmptyState";
import ErrorAlert from "@/components/ui/ErrorAlert";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { siteConfig } from "@/lib/site-config";
import { formatRupiah } from "@/lib/ui-format";

// Data katalog harus selalu terbaru dari database
export const dynamic = "force-dynamic";

interface CatalogItem {
  id: string;
  code: string;
  name: string;
  unit: string;
  price: number;
  imageUrl: string | null;
}

const HIGHLIGHT_COLORS = [
  "text-[#0D4A3E]",
  "text-[#0D4A3E]",
  "text-[#0D4A3E]",
] as const;

const STEP_COLORS = [
  {
    card: "border-rose-700 bg-rose-600",
    badge: "bg-white text-rose-700",
    title: "text-white",
    desc: "text-rose-50",
  },
  {
    card: "border-amber-500 bg-amber-400",
    badge: "bg-amber-950 text-amber-300",
    title: "text-amber-950",
    desc: "text-amber-950/90",
  },
  {
    card: "border-emerald-700 bg-emerald-600",
    badge: "bg-white text-emerald-700",
    title: "text-white",
    desc: "text-emerald-50",
  },
  {
    card: "border-sky-700 bg-sky-600",
    badge: "bg-white text-sky-700",
    title: "text-white",
    desc: "text-sky-50",
  },
  {
    card: "border-violet-700 bg-violet-600",
    badge: "bg-white text-violet-700",
    title: "text-white",
    desc: "text-violet-50",
  },
] as const;

async function getCatalog(): Promise<{ items: CatalogItem[]; failed: boolean }> {
  try {
    const rows = await prisma.wasteCategory.findMany({
      where: { is_active: true },
      orderBy: { code: "asc" },
    });
    return {
      failed: false,
      items: rows.map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name,
        unit: r.unit,
        price: r.current_price_per_kg.toNumber(),
        imageUrl: r.public_image_url,
      })),
    };
  } catch (error) {
    logger.error(
      { error, context: "API", operation: "landing.getCatalog" },
      "Gagal memuat katalog sampah"
    );
    return { items: [], failed: true };
  }
}

function SectionHeading({
  id,
  eyebrow,
  title,
  desc,
}: {
  id: string;
  eyebrow: string;
  title: string;
  desc?: string;
}) {
  return (
    <div className="mb-8 max-w-2xl">
      <p className="text-xs font-bold uppercase tracking-widest text-[#0D4A3E]">
        {eyebrow}
      </p>
      <h2
        id={id}
        className="mt-2 text-2xl font-bold tracking-tight text-[#18181B] sm:text-3xl"
      >
        {title}
      </h2>
      {desc && (
        <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">{desc}</p>
      )}
    </div>
  );
}

export default async function Home() {
  const { items, failed } = await getCatalog();
  const { profile, procedure, schedule, location } = siteConfig;
  const mapSrc = `https://www.google.com/maps?q=${encodeURIComponent(location.mapQuery)}&output=embed`;

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F8F7] text-[#18181B]">
      <PublicNavbar />

      <main id="main-content" tabIndex={-1} className="flex-1">
        {/* 1. PROFIL + 7. TOMBOL DAFTAR (Hero Asimetris 2 Kolom dengan 3D Background) */}
        <section
          aria-labelledby="profil"
          className="relative overflow-hidden"
        >
          {/* Lapisan 3D Background (eco-earth.glb) */}
          <div className="pointer-events-auto absolute inset-0 z-0 md:translate-x-[18%]">
            <HeroEarthClientWrapper />
          </div>

          {/* Lapisan Gradient Lembut agar Kontras Teks Kiri Terjaga */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-r from-[#F6F8F7] via-[#F6F8F7]/85 to-transparent"
          />

          <div className="pointer-events-none relative z-10 mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pb-20 sm:pt-16">
            <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
              {/* Kolom Kiri: Editorial Copy & CTA */}
              <div className="pointer-events-auto lg:col-span-7">
                <h1
                  id="profil"
                  className="text-4xl font-bold leading-[1.08] tracking-tight text-[#18181B] sm:text-5xl lg:text-[3.25rem]"
                >
                  {profile.headline}
                </h1>

                <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                  {profile.summary}
                </p>

                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <Link
                    href="/register"
                    className="inline-flex items-center justify-center rounded-xl bg-[#0D4A3E] px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#09362D]"
                  >
                    Daftar Nasabah
                  </Link>
                  <Link
                    href="#katalog"
                    className="inline-flex items-center justify-center rounded-xl border border-slate-200/90 bg-white px-6 py-3.5 text-sm font-semibold text-[#18181B] transition-colors hover:border-sky-300 hover:bg-sky-50/60"
                  >
                    Lihat Harga Sampah
                  </Link>
                </div>

                <ul className="mt-10 grid grid-cols-1 gap-4 border-t border-slate-200/90 pt-6 sm:grid-cols-3">
                  {profile.highlights.map((text, idx) => (
                    <li key={text} className="space-y-1">
                      <span
                        className={`font-display block text-sm font-bold tabular-nums ${HIGHLIGHT_COLORS[idx % HIGHLIGHT_COLORS.length]
                          }`}
                      >
                        0{idx + 1}
                      </span>
                      <span className="block text-xs leading-relaxed text-slate-600">{text}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Kolom Kanan: Simulasi Kalkulator Setoran Sampah */}
              <div className="pointer-events-auto lg:col-span-5">
                <WasteCalculator items={items} />
              </div>
            </div>
          </div>
        </section>

        {/* 2. JENIS SAMPAH + 3. HARGA PER KG (Kartu Bersih Flat) */}
        <section
          id="katalog"
          aria-labelledby="katalog-title"
          className="scroll-mt-20 border-y border-slate-200/90 bg-white py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionHeading
              id="katalog-title"
              eyebrow="Katalog & Harga Terkini"
              title="Sampah yang Kami Terima"
              desc="Harga per kilogram diperbarui secara langsung oleh admin dan dikunci otomatis pada setiap transaksi setoran."
            />

            {failed ? (
              <ErrorAlert
                title="Katalog gagal dimuat"
                message="Kami belum bisa mengambil daftar jenis sampah. Muat ulang halaman beberapa saat lagi."
              />
            ) : items.length === 0 ? (
              <EmptyState
                title="Belum ada jenis sampah aktif"
                description="Daftar jenis sampah akan tampil di sini setelah admin menambahkannya."
              />
            ) : (
              <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-none transition-colors hover:border-slate-300"
                  >
                    <div className="aspect-[4/3] w-full border-b border-slate-200/90 bg-[#F6F8F7]">
                      {item.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.imageUrl}
                          alt={`Foto ${item.name}`}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-400">
                          <span className="text-xs font-semibold uppercase tracking-widest">
                            {item.code}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="p-5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold tracking-wider text-slate-500">
                          {item.code}
                        </span>
                        <span className="text-[11px] font-medium uppercase text-slate-400">
                          per {item.unit}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-base font-bold tracking-tight text-[#18181B]">
                        {item.name}
                      </h3>
                      <p className="font-display mt-3 text-2xl font-bold tracking-tight tabular-nums text-[#0D4A3E]">
                        {formatRupiah(item.price)}
                        <span className="ml-1.5 font-sans text-xs font-medium text-slate-500">
                          / {item.unit}
                        </span>
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* 4. PROSEDUR SETORAN + 5. JADWAL OPERASIONAL + 6. LOKASI (Bento Grid) */}
        <section aria-label="Informasi layanan, prosedur, jadwal, dan lokasi" className="py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Bento Card 1: Prosedur Setoran */}
              <section
                id="prosedur"
                aria-labelledby="prosedur-title"
                className="scroll-mt-20 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-none sm:p-8 lg:col-span-12"
              >
                <SectionHeading
                  id="prosedur-title"
                  eyebrow="Prosedur Setoran"
                  title="Lima Langkah Menabung Sampah"
                  desc="Alur terstruktur dari pendaftaran hingga saldo tercatat otomatis di akun Anda."
                />
                <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {procedure.map((step, i) => {
                    const stepTheme = STEP_COLORS[i % STEP_COLORS.length];
                    return (
                      <li
                        key={step.title}
                        className={`rounded-xl border p-5 ${stepTheme.card}`}
                      >
                        <span
                          className={`font-display inline-flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold tabular-nums ${stepTheme.badge}`}
                        >
                          0{i + 1}
                        </span>
                        <h3 className={`mt-4 text-sm font-bold tracking-tight ${stepTheme.title}`}>
                          {step.title}
                        </h3>
                        <p className={`mt-1.5 text-xs leading-relaxed ${stepTheme.desc}`}>
                          {step.description}
                        </p>
                      </li>
                    );
                  })}
                </ol>
              </section>

              {/* Bento Card 2: Jadwal Operasional (5 kolom) */}
              <section
                id="jadwal"
                aria-labelledby="jadwal-title"
                className="scroll-mt-20 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-none sm:p-8 lg:col-span-5"
              >
                <SectionHeading
                  id="jadwal-title"
                  eyebrow="Jadwal Operasional"
                  title="Jam Layanan Penimbangan"
                />
                <ul className="divide-y divide-slate-200/90 overflow-hidden rounded-xl border border-slate-200/90 bg-[#F6F8F7]">
                  {schedule.map((row) => (
                    <li
                      key={row.day}
                      className="flex items-center justify-between gap-4 px-4 py-3.5"
                    >
                      <span className="text-sm font-semibold text-[#18181B]">{row.day}</span>
                      <span
                        className={`text-xs font-semibold tabular-nums ${row.open ? "text-[#0D4A3E]" : "text-rose-700"
                          }`}
                      >
                        {row.hours}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>

              {/* Bento Card 3: Lokasi & Kontak (7 kolom) */}
              <section
                id="lokasi"
                aria-labelledby="lokasi-title"
                className="scroll-mt-20 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-none sm:p-8 lg:col-span-7"
              >
                <SectionHeading
                  id="lokasi-title"
                  eyebrow="Lokasi & Kontak"
                  title="Temukan Titik Setor"
                />
                <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-[#F6F8F7]">
                  <iframe
                    title={`Peta lokasi ${location.placeName}`}
                    src={mapSrc}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="h-56 w-full border-0"
                  />
                </div>
                <address className="mt-5 grid grid-cols-1 gap-3 text-sm not-italic text-slate-700 sm:grid-cols-2">
                  <p className="sm:col-span-2">
                    <strong className="block font-semibold text-[#18181B]">
                      {location.placeName}
                    </strong>
                    <span className="text-xs text-slate-600">{location.address}</span>
                  </p>
                  <p className="text-xs font-medium tabular-nums text-slate-700">{location.phone}</p>
                  <p className="text-xs font-medium text-slate-700">{location.email}</p>
                </address>
              </section>
            </div>
          </div>
        </section>

        {/* 7. TOMBOL DAFTAR NASABAH (CTA penutup) */}
        <section aria-label="Ajakan mendaftar" className="px-4 pb-16 sm:px-6">
          <div className="mx-auto max-w-6xl rounded-2xl border border-[#0D4A3E] bg-[#0D4A3E] px-6 py-12 text-center text-white shadow-none sm:px-10">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#BEF264]">
              Mulai Kontribusi Lingkungan
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
              Siap Mulai Menabung Sampah?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-emerald-100/90 sm:text-base">
              Daftar sebagai nasabah, unggah dokumen pendaftaran Anda, dan mulai kumpulkan saldo
              dari sampah terpilah.
            </p>
            <Link
              href="/register"
              className="mt-7 inline-flex items-center justify-center rounded-xl bg-[#BEF264] px-7 py-3.5 text-sm font-bold text-[#1A2E05] transition-colors hover:bg-[#d4f98a]"
            >
              Daftar Nasabah Sekarang
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
