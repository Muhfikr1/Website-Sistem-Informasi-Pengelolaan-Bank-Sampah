/**
 * Menyiapkan dua bucket Supabase Storage yang dibutuhkan aplikasi. Aman dijalankan berulang.
 *
 *   catalog            PUBLIK  foto katalog di halaman utama (maks 2 MB)
 *   private-documents  PRIVAT  KTP, berkas pendaftaran, dan CV (maks 5 MB)
 *
 * Skrip ini juga MENGUJI KEBOCORAN: ia mengunggah satu berkas uji ke bucket privat, lalu mencoba
 * mengunduhnya memakai kunci anon (kunci yang boleh diketahui publik). Jika berhasil terunduh,
 * berarti ada kebijakan RLS yang terlalu longgar dan KTP nasabah bisa dibaca siapa saja.
 *
 * Jalankan:  npx tsx --env-file=.env scripts/setup-storage.ts
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabase, SUPABASE_PRIVATE_BUCKET, SUPABASE_PUBLIC_BUCKET } from "../lib/supabase";

const BUCKETS = [
  { name: SUPABASE_PUBLIC_BUCKET, isPublic: true, maxBytes: 2 * 1024 * 1024 },
  { name: SUPABASE_PRIVATE_BUCKET, isPublic: false, maxBytes: 5 * 1024 * 1024 },
];

type Bucket = (typeof BUCKETS)[number];

/** Membuat bucket jika belum ada, atau membetulkan statusnya (publik atau privat) jika salah. */
export async function ensureBucket(client: SupabaseClient, bucket: Bucket): Promise<void> {
  const label = `'${bucket.name}' (${bucket.isPublic ? "publik" : "privat"})`;
  const { data: existing } = await client.storage.getBucket(bucket.name);

  if (!existing) {
    const { error } = await client.storage.createBucket(bucket.name, {
      public: bucket.isPublic,
      fileSizeLimit: bucket.maxBytes,
    });
    if (error) throw new Error(`Gagal membuat bucket ${label}: ${error.message}`);
    console.log(`✔ Bucket ${label} dibuat`);
    return;
  }

  if (existing.public !== bucket.isPublic) {
    const { error } = await client.storage.updateBucket(bucket.name, {
      public: bucket.isPublic,
      fileSizeLimit: bucket.maxBytes,
    });
    if (error) throw new Error(`Gagal mengubah bucket ${label}: ${error.message}`);
    console.log(`✔ Bucket ${label} sebelumnya ${existing.public ? "publik" : "privat"}, sekarang sudah dibetulkan`);
    return;
  }
  console.log(`✔ Bucket ${label} sudah ada dan statusnya benar`);
}

/**
 * Mengembalikan true jika bucket privat BOCOR (berkas uji bisa diunduh dengan kunci anon).
 * Mengembalikan null jika uji tidak bisa dijalankan.
 */
export async function isPrivateBucketLeaking(
  service: SupabaseClient,
  anon: SupabaseClient | null,
  bucketName: string
): Promise<boolean | null> {
  if (!anon) return null;
  const probeKey = `_probe/${Date.now()}.txt`;

  const { error: uploadError } = await service.storage
    .from(bucketName)
    .upload(probeKey, Buffer.from("berkas uji kebocoran"), { contentType: "text/plain", upsert: true });
  if (uploadError) return null;

  try {
    const { data, error } = await anon.storage.from(bucketName).download(probeKey);
    return !error && data !== null;
  } finally {
    await service.storage.from(bucketName).remove([probeKey]);
  }
}

async function main() {
  for (const bucket of BUCKETS) await ensureBucket(supabase, bucket);

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY;
  const anon =
    url && anonKey ? createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } }) : null;

  const leaking = await isPrivateBucketLeaking(supabase, anon, SUPABASE_PRIVATE_BUCKET);
  if (leaking === null) {
    console.log("- Uji kebocoran dilewati (kunci anon tidak ada di .env, atau berkas uji gagal diunggah).");
  } else if (leaking) {
    console.log(`\n✘ BAHAYA: bucket privat '${SUPABASE_PRIVATE_BUCKET}' BISA dibaca dengan kunci anon.`);
    console.log("  Hapus kebijakan RLS yang terlalu longgar di Supabase SQL Editor. Lihat bagian Keamanan di README.md.");
    process.exitCode = 1;
  } else {
    console.log(`✔ Bucket privat '${SUPABASE_PRIVATE_BUCKET}' tidak bisa dibaca dengan kunci anon.`);
  }
}

// Hanya berjalan saat dipanggil langsung (bukan saat diimpor untuk pengujian)
if (process.argv[1] && /setup-storage\.[cm]?[jt]s$/.test(process.argv[1])) {
  main().catch((error) => {
    console.error("✘ Gagal:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
