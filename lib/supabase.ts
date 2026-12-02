import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";

// Di lingkungan development / local machine (misalnya Windows dengan inspeksi SSL oleh antivirus lokal seperti Avast/AVG),
// Node.js runtime dapat gagal memvalidasi sertifikat TLS (UNABLE_TO_VERIFY_LEAF_SIGNATURE).
if (process.env.NODE_ENV !== "production" || process.env.ALLOW_INSECURE_TLS === "true") {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
}

function getValidSupabaseUrl(): string {
  const envUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  if (!envUrl) return "https://placeholder-project.supabase.co";
  try {
    const parsed = new URL(envUrl);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return envUrl;
    }
  } catch {
    // URL mengandung karakter tidak valid seperti [YOUR-PROJECT-REF]
  }
  return "https://placeholder-project.supabase.co";
}

const supabaseUrl = getValidSupabaseUrl();

// Server-side Supabase client menggunakan SUPABASE_SERVICE_ROLE_KEY untuk bypass RLS pada storage privat
const supabaseServiceRoleKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  "placeholder-key";

export const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

export const SUPABASE_PUBLIC_BUCKET =
  process.env.SUPABASE_PUBLIC_BUCKET || "catalog";
export const SUPABASE_PRIVATE_BUCKET =
  process.env.SUPABASE_PRIVATE_BUCKET ||
  process.env.SUPABASE_STORAGE_BUCKET ||
  "private-documents";

// Kompatibilitas mundur
export const PRIVATE_DOCUMENTS_BUCKET = SUPABASE_PRIVATE_BUCKET;

/**
 * Normalisasi object key / file_path dari database agar tidak mengandung
 * prefix URL Supabase Storage atau duplikasi nama bucket saat memanggil createSignedUrl / download.
 */
export function normalizeStorageObjectKey(
  rawPath: string,
  bucketName: string = SUPABASE_PRIVATE_BUCKET
): string {
  let cleaned = (rawPath || "").trim();
  if (!cleaned) return "";

  // Jika tersimpan dalam bentuk URL penuh Supabase Storage, ambil path setelah /object/<mode>/<bucket>/
  if (cleaned.startsWith("http://") || cleaned.startsWith("https://")) {
    try {
      const url = new URL(cleaned);
      cleaned = url.pathname;
    } catch {
      // Abaikan jika bukan URL valid
    }
  }

  // Hapus prefix endpoint storage Supabase jika ada
  cleaned = cleaned.replace(/^\/?storage\/v1\/object\/(?:public|sign|authenticated)\//, "");
  // Hapus leading slash
  cleaned = cleaned.replace(/^\/+/, "");
  // Hapus prefix nama bucket jika tersimpan ganda (misal: "private-documents/ktp/a.pdf" -> "ktp/a.pdf")
  const escapedBucket = bucketName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  cleaned = cleaned.replace(new RegExp(`^${escapedBucket}/`), "");
  cleaned = cleaned.replace(/^private-documents\//, "");

  return cleaned;
}

/**
 * Mengunggah berkas privat (KTP, pendaftaran, CV) ke private bucket Supabase Storage
 */
export async function uploadPrivateDocument(
  fileBuffer: Buffer | Uint8Array,
  fileName: string,
  mimeType: string,
  bucketName: string = SUPABASE_PRIVATE_BUCKET
): Promise<{ path: string; bucket: string }> {
  const sanitized = fileName.replace(/[^a-zA-Z0-9.-]/g, "_");
  const storageObjectKey = `${Date.now()}_${randomUUID()}_${sanitized}`;

  const { data, error } = await supabase.storage
    .from(bucketName)
    .upload(storageObjectKey, fileBuffer, {
      contentType: mimeType || "application/octet-stream",
      upsert: false,
    });

  if (error) {
    throw new Error(`Gagal mengunggah berkas ke Supabase Private Bucket (${bucketName}): ${error.message}`);
  }

  return {
    path: normalizeStorageObjectKey(data?.path || storageObjectKey, bucketName),
    bucket: bucketName,
  };
}

/**
 * Membuat Signed URL berbatas waktu untuk dokumen privat Supabase Storage
 */
export async function createPrivateDocumentSignedUrl(
  objectKey: string,
  expiresInSeconds: number = 300, // default 5 menit (300 detik)
  bucketName: string = SUPABASE_PRIVATE_BUCKET
): Promise<{ signedUrl: string | null; error: Error | null }> {
  const normalizedPath = normalizeStorageObjectKey(objectKey, bucketName);
  if (!normalizedPath) {
    return { signedUrl: null, error: null };
  }

  try {
    const { data, error } = await supabase.storage
      .from(bucketName)
      .createSignedUrl(normalizedPath, expiresInSeconds);

    if (error || !data?.signedUrl) {
      if (supabaseServiceRoleKey.startsWith("sb_publishable_") || supabaseServiceRoleKey === "placeholder-key") {
        console.error(
          "[SUPABASE_STORAGE_CONFIG_ERROR] SUPABASE_SERVICE_ROLE_KEY belum menggunakan secret service_role key sehingga akses Signed URL ke bucket privat ditolak RLS."
        );
      }
      return { signedUrl: null, error: error ? new Error(error.message) : null };
    }

    let finalUrl = data.signedUrl;
    if (finalUrl.startsWith("/")) {
      const baseUrl = supabaseUrl.replace(/\/+$/, "");
      finalUrl = `${baseUrl}${finalUrl}`;
    }

    return { signedUrl: finalUrl, error: null };
  } catch (err: unknown) {
    return {
      signedUrl: null,
      error: err instanceof Error ? err : new Error(String(err)),
    };
  }
}

/**
 * Mengunggah foto katalog sampah publik ke catalog bucket Supabase Storage
 */
export async function uploadPublicCatalogImage(
  fileBuffer: Buffer | Uint8Array,
  fileName: string,
  mimeType: string
): Promise<{ publicUrl: string; path: string }> {
  const sanitized = fileName.replace(/[^a-zA-Z0-9.-]/g, "_");
  const storageObjectKey = `catalog_${Date.now()}_${randomUUID()}_${sanitized}`;

  const { data, error } = await supabase.storage
    .from(SUPABASE_PUBLIC_BUCKET)
    .upload(storageObjectKey, fileBuffer, {
      contentType: mimeType || "image/jpeg",
      upsert: false,
    });

  if (error) {
    throw new Error(`Gagal mengunggah gambar ke Supabase Public Bucket: ${error.message}`);
  }

  const uploadedPath = data?.path || storageObjectKey;
  const { data: publicUrlData } = supabase.storage
    .from(SUPABASE_PUBLIC_BUCKET)
    .getPublicUrl(uploadedPath);

  return {
    publicUrl: publicUrlData.publicUrl,
    path: uploadedPath,
  };
}
