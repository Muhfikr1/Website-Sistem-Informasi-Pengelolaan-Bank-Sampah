import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { supabase, SUPABASE_PRIVATE_BUCKET, uploadPrivateDocument } from "@/lib/supabase";
import { checkRateLimit, getClientIp, createRateLimitResponse } from "@/lib/ratelimit";
import { logger } from "@/lib/logger";
import { detectMimeFromBytes, validateDocumentMeta } from "@/lib/upload-rules";
import bcrypt from "bcryptjs";
import { z } from "zod";

const registerBodySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama wajib diisi.")
    .max(100, "Nama maksimal 100 karakter."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Format email tidak valid.")
    .min(1, "Email wajib diisi."),
  password: z
    .string()
    .min(6, "Kata sandi minimal terdiri dari 6 karakter.")
    .max(100, "Kata sandi maksimal 100 karakter."),
  phone: z.string().trim().max(30, "Nomor telepon maksimal 30 karakter.").optional().nullable(),
  address: z.string().trim().max(300, "Alamat maksimal 300 karakter.").optional().nullable(),
});

function getStringField(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  return typeof value === "string" ? value : undefined;
}

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);

  // 1. Rate Limiting (Maks 10 percobaan per 1 menit per IP)
  const rateLimitResult = checkRateLimit(`register:${clientIp}`, {
    limit: 10,
    windowMs: 60 * 1000,
  });

  if (!rateLimitResult.success) {
    logger.warn(
      { ip: clientIp, remaining: rateLimitResult.remaining },
      "Rate limit exceeded pada endpoint register"
    );
    return createRateLimitResponse(rateLimitResult.reset);
  }

  let uploadedStoragePath: string | null = null;

  try {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json(
        { error: "Format permintaan tidak valid. Gunakan multipart/form-data." },
        { status: 400 }
      );
    }

    const phoneValue = getStringField(formData, "phone")?.trim();
    const addressValue = getStringField(formData, "address")?.trim();

    const rawData = {
      name: getStringField(formData, "name") ?? "",
      email: getStringField(formData, "email") ?? "",
      password: getStringField(formData, "password") ?? "",
      phone: phoneValue ? phoneValue : null,
      address: addressValue ? addressValue : null,
    };

    // 2. Validasi Skema Zod (Validasi Lapis 2)
    const validationResult = registerBodySchema.safeParse(rawData);
    if (!validationResult.success) {
      const firstIssue = validationResult.error.issues[0];
      const firstError = firstIssue?.message || "Data input tidak valid.";
      logger.warn({ ip: clientIp, errors: validationResult.error.issues }, "Validasi data register gagal");
      return NextResponse.json(
        { error: firstError, field: firstIssue?.path.join(".") },
        { status: 400 }
      );
    }

    const { name, email, password, phone, address } = validationResult.data;
    const documentFile = formData.get("document");

    // Validasi berkas dokumen (keberadaan, ukuran <= 5 MB, tipe & isi asli)
    if (!(documentFile instanceof File) || documentFile.size === 0) {
      return NextResponse.json(
        { error: "Berkas dokumen pendaftaran / KTP wajib diunggah.", field: "document" },
        { status: 400 }
      );
    }

    const metaError = validateDocumentMeta(documentFile);
    if (metaError) {
      return NextResponse.json({ error: metaError, field: "document" }, { status: 400 });
    }

    const fileBytes = await documentFile.arrayBuffer();
    const fileBuffer = Buffer.from(fileBytes);
    const detectedMime = detectMimeFromBytes(fileBuffer);
    if (!detectedMime) {
      return NextResponse.json(
        { error: "Isi berkas harus berupa PDF, JPG, atau PNG yang valid.", field: "document" },
        { status: 400 }
      );
    }

    logger.info({ ip: clientIp, email }, "Memproses pendaftaran nasabah baru");

    // 3. Cek keunikan email
    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      logger.warn({ ip: clientIp, email }, "Upaya pendaftaran dengan email yang sudah ada");
      return NextResponse.json(
        { error: "Email sudah terdaftar. Silakan gunakan email lain.", field: "email" },
        { status: 409 }
      );
    }

    // Hash kata sandi
    const password_hash = await bcrypt.hash(password, 10);

    // 4. Upload berkas ke Supabase Private Bucket
    const uploadResult = await uploadPrivateDocument(
      fileBuffer,
      documentFile.name || "dokumen-pendaftaran.pdf",
      detectedMime
    );
    uploadedStoragePath = uploadResult.path;

    // 5. Database Transaction: Simpan data User nasabah & metadata berkas di tabel user_documents
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name,
          email,
          password_hash,
          phone: phone ?? null,
          address: address ?? null,
          role: "nasabah",
          balance: 0.0,
        },
      });

      const document = await tx.userDocument.create({
        data: {
          user_id: user.id,
          document_type: "BERKAS_PENDAFTARAN",
          original_name: (documentFile.name || "dokumen-pendaftaran.pdf").slice(0, 200),
          storage_bucket: SUPABASE_PRIVATE_BUCKET,
          storage_object_key: uploadedStoragePath as string,
          mime_type: detectedMime,
          size_bytes: documentFile.size,
        },
      });

      return { user, document };
    });

    logger.info(
      { userId: result.user.id, email: result.user.email, documentId: result.document.id },
      "Registrasi nasabah dan penyimpanan dokumen privat berhasil"
    );

    return NextResponse.json(
      {
        success: true,
        message: "Pendaftaran nasabah berhasil dilakukan.",
        user: {
          id: result.user.id,
          name: result.user.name,
          email: result.user.email,
          role: result.user.role,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    // Rollback berkas Supabase jika transaksi database gagal
    if (uploadedStoragePath) {
      try {
        await supabase.storage
          .from(SUPABASE_PRIVATE_BUCKET)
          .remove([uploadedStoragePath]);
        logger.info({ path: uploadedStoragePath }, "Berkas Supabase di-rollback setelah error transaksi");
      } catch (cleanupErr) {
        console.error("[REGISTER_ROLLBACK_ERROR]", { path: uploadedStoragePath, cleanupErr });
        logger.error({ cleanupErr, path: uploadedStoragePath }, "Gagal membersihkan berkas Supabase saat rollback");
      }
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { error: "Email sudah terdaftar. Silakan gunakan email lain.", field: "email" },
        { status: 409 }
      );
    }

    console.error("[REGISTER_ERROR]", {
      ip: clientIp,
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    logger.error({ err: error, ip: clientIp }, "Error pada registrasi nasabah");

    return NextResponse.json(
      { error: "Terjadi kesalahan internal pada server saat registrasi. Silakan coba beberapa saat lagi." },
      { status: 500 }
    );
  }
}
