/**
 * Seeder final (minggu 4): 1 admin, 2 petugas, 5 nasabah, 5 jenis sampah,
 * metadata dokumen privat (CV petugas, KTP nasabah), 5 transaksi setoran
 * (SET-001 s/d SET-005), dan 3 contoh penarikan saldo (WD-001 s/d WD-003)
 * sesuai Bab 8 rencana kerja.
 *
 * Aman dijalankan berulang: seeder hanya MEMBUAT data yang belum ada
 * (upsert tanpa update), jadi tidak menimpa data uji rekan satu tim
 * pada database bersama.
 *
 * Jalankan: npm run db:seed
 * Kata sandi semua akun: password123
 */
import bcrypt from "bcryptjs";
import fs from "node:fs/promises";
import path from "node:path";
import { Prisma, type DocumentType, type Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { supabase, SUPABASE_PRIVATE_BUCKET, SUPABASE_PUBLIC_BUCKET } from "../lib/supabase";
import { createContextLogger, logTimed } from "../lib/logger";

const log = createContextLogger("SEED");

const DEFAULT_PASSWORD = "password123";

// Berkas contoh dari repo; dipakai untuk semua dokumen privat dummy.
const SAMPLE_FILE_PATH = path.join(process.cwd(), "sample_ktp.pdf");

interface SeedDocument {
  type: DocumentType;
  objectKey: string; // lokasi berkas di Private Bucket
}

interface SeedUser {
  name: string;
  email: string;
  role: Role;
  balance: number;
  document?: SeedDocument;
}

const USERS: SeedUser[] = [
  { name: "Raka Pratama", email: "admin@banksampah.id", role: "admin", balance: 0 },
  {
    name: "Dimas Saputra",
    email: "petugas1@banksampah.id",
    role: "petugas",
    balance: 0,
    document: { type: "CV", objectKey: "cv/cv_dimas_petugas1.pdf" },
  },
  { name: "Rina Wulandari", email: "petugas2@banksampah.id", role: "petugas", balance: 0 },
  {
    name: "Budi Santoso",
    email: "budi@mail.com",
    role: "nasabah",
    balance: 45000,
    document: { type: "KTP", objectKey: "ktp/ktp_pendaftaran_budi.pdf" },
  },
  {
    name: "Siti Aminah",
    email: "siti@mail.com",
    role: "nasabah",
    balance: 25000,
    document: { type: "KTP", objectKey: "ktp/ktp_pendaftaran_siti.pdf" },
  },
  {
    name: "Andi Wijaya",
    email: "andi@mail.com",
    role: "nasabah",
    balance: 36000,
    document: { type: "KTP", objectKey: "ktp/ktp_pendaftaran_andi.pdf" },
  },
  {
    name: "Dewi Lestari",
    email: "dewi@mail.com",
    role: "nasabah",
    balance: 30000,
    document: { type: "KTP", objectKey: "ktp/ktp_pendaftaran_dewi.pdf" },
  },
  {
    name: "Hendra Gunawan",
    email: "hendra@mail.com",
    role: "nasabah",
    balance: 31250,
    document: { type: "KTP", objectKey: "ktp/ktp_pendaftaran_hendra.pdf" },
  },
];

const WASTE_CATEGORIES = [
  { code: "SMP-01", name: "Botol Plastik PET Bersih", price: 4000, imageFile: "botol_pet.jpg" },
  { code: "SMP-02", name: "Kardus / Karton Kering", price: 2500, imageFile: "kardus.jpg" },
  { code: "SMP-03", name: "Kaleng Aluminium", price: 12000, imageFile: "aluminium.jpg" },
  { code: "SMP-04", name: "Kertas HVS / Buku Tulis", price: 3000, imageFile: "kertas_hvs.jpg" },
  { code: "SMP-05", name: "Besi / Logam Campuran", price: 5000, imageFile: "besi.jpg" },
];

/** URL publik gambar katalog. Null jika NEXT_PUBLIC_SUPABASE_URL belum diisi. */
function publicCatalogUrl(fileName: string): string | null {
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  if (!baseUrl.startsWith("http")) return null;
  return supabase.storage.from(SUPABASE_PUBLIC_BUCKET).getPublicUrl(fileName).data.publicUrl;
}

async function seedWasteCategories(): Promise<number> {
  for (const item of WASTE_CATEGORIES) {
    await prisma.wasteCategory.upsert({
      where: { code: item.code },
      update: {},
      create: {
        code: item.code,
        name: item.name,
        unit: "kg",
        current_price_per_kg: item.price,
        public_image_url: publicCatalogUrl(item.imageFile),
        is_active: true,
      },
    });
  }
  return WASTE_CATEGORIES.length;
}

async function seedUsers(): Promise<Map<string, string>> {
  const passwordHash = await bcrypt.hash(DEFAULT_PASSWORD, 10);
  const userIds = new Map<string, string>();

  for (const item of USERS) {
    const user = await prisma.user.upsert({
      where: { email: item.email },
      update: {},
      create: {
        name: item.name,
        email: item.email,
        password_hash: passwordHash,
        role: item.role,
        balance: item.balance,
      },
    });
    userIds.set(item.email, user.id);
  }
  return userIds;
}

async function seedDocuments(userIds: Map<string, string>): Promise<number> {
  const fileBytes = await fs.readFile(SAMPLE_FILE_PATH);
  let created = 0;

  for (const item of USERS) {
    if (!item.document) continue;

    const userId = userIds.get(item.email);
    if (!userId) throw new Error(`ID pengguna untuk ${item.email} tidak ditemukan.`);
    const { type, objectKey } = item.document;

    // Jika pengguna sudah mengganti dokumennya sendiri (key berbeda), jangan ditimpa.
    const existing = await prisma.userDocument.findFirst({
      where: { user_id: userId, document_type: type },
      select: { storage_object_key: true },
    });
    if (existing && existing.storage_object_key !== objectKey) continue;

    // Unggah berkas contoh agar /documents/[id]/view benar-benar bisa membukanya.
    // Gagal unggah hanya memberi peringatan: metadata di database tetap dibuat.
    const { error } = await supabase.storage
      .from(SUPABASE_PRIVATE_BUCKET)
      .upload(objectKey, fileBytes, { contentType: "application/pdf", upsert: true });
    if (error) {
      log.warn({ operation: "upload_sample", objectKey, err: error }, "Gagal mengunggah berkas contoh");
    }

    if (existing) continue; // baris sudah ada, tidak perlu dibuat lagi

    await prisma.userDocument.create({
      data: {
        user_id: userId,
        document_type: type,
        original_name: path.basename(objectKey),
        storage_bucket: SUPABASE_PRIVATE_BUCKET,
        storage_object_key: objectKey,
        mime_type: "application/pdf",
        size_bytes: fileBytes.length,
      },
    });
    created += 1;
  }
  return created;
}

// ---------------------------------------------------------------------------
// Data transaksi contoh (Bab 8.3). Saldo awal nasabah di USERS di atas SUDAH
// merupakan hasil dari setoran ini, jadi seeder TIDAK menambah saldo lagi;
// seeder hanya mencatat riwayat setoran dan mutasinya.
// ---------------------------------------------------------------------------
interface SeedDepositItem {
  categoryCode: string;
  weightKg: string;
  priceSnapshot: string; // harga yang dikunci saat setoran, ditulis eksplisit
}

interface SeedDeposit {
  code: string;
  email: string;
  daysAgo: number;
  items: SeedDepositItem[];
}

const SEED_DEPOSITS: SeedDeposit[] = [
  {
    code: "SET-001",
    email: "budi@mail.com",
    daysAgo: 12,
    items: [
      { categoryCode: "SMP-01", weightKg: "5", priceSnapshot: "4000" },
      { categoryCode: "SMP-05", weightKg: "5", priceSnapshot: "5000" },
    ],
  },
  {
    code: "SET-002",
    email: "siti@mail.com",
    daysAgo: 10,
    items: [{ categoryCode: "SMP-02", weightKg: "10", priceSnapshot: "2500" }],
  },
  {
    code: "SET-003",
    email: "andi@mail.com",
    daysAgo: 8,
    items: [{ categoryCode: "SMP-03", weightKg: "3", priceSnapshot: "12000" }],
  },
  {
    code: "SET-004",
    email: "dewi@mail.com",
    daysAgo: 6,
    items: [{ categoryCode: "SMP-04", weightKg: "10", priceSnapshot: "3000" }],
  },
  {
    // Dibuat SETELAH harga SMP-01 naik menjadi Rp 4.500 (SET-001 Budi tetap memakai Rp 4.000).
    code: "SET-005",
    email: "hendra@mail.com",
    daysAgo: 4,
    items: [
      { categoryCode: "SMP-01", weightKg: "2.5", priceSnapshot: "4500" },
      { categoryCode: "SMP-05", weightKg: "4", priceSnapshot: "5000" },
    ],
  },
];

interface SeedWithdrawal {
  code: string;
  email: string;
  amount: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  daysAgo: number;
  rejectionReason?: string;
}

const SEED_WITHDRAWALS: SeedWithdrawal[] = [
  { code: "WD-001", email: "budi@mail.com", amount: "20000", status: "APPROVED", daysAgo: 2 },
  {
    code: "WD-002",
    email: "siti@mail.com",
    amount: "50000",
    status: "REJECTED",
    daysAgo: 1,
    rejectionReason: "Ditolak otomatis: nominal melebihi saldo efektif (Rp 25.000).",
  },
  // Dibiarkan PENDING supaya bisa diklik Setujui oleh admin saat demo langsung.
  { code: "WD-003", email: "andi@mail.com", amount: "15000", status: "PENDING", daysAgo: 0 },
];

const DAY_MS = 24 * 60 * 60 * 1000;

async function seedDeposits(userIds: Map<string, string>): Promise<number> {
  const petugasId = userIds.get("petugas1@banksampah.id");
  if (!petugasId) throw new Error("Petugas petugas1@banksampah.id tidak ditemukan.");

  const codes = [...new Set(SEED_DEPOSITS.flatMap((d) => d.items.map((i) => i.categoryCode)))];
  const categories = await prisma.wasteCategory.findMany({ where: { code: { in: codes } } });
  const categoryId = new Map(categories.map((c) => [c.code, c.id]));

  let created = 0;
  for (const dep of SEED_DEPOSITS) {
    // Idempoten: kode transaksi yang sudah ada dilewati.
    const existing = await prisma.deposit.findUnique({ where: { transaction_code: dep.code } });
    if (existing) continue;

    const nasabahId = userIds.get(dep.email);
    if (!nasabahId) throw new Error(`Nasabah ${dep.email} tidak ditemukan.`);

    let totalWeight = new Prisma.Decimal(0);
    let totalAmount = new Prisma.Decimal(0);
    const items = dep.items.map((item) => {
      const id = categoryId.get(item.categoryCode);
      if (!id) throw new Error(`Kategori ${item.categoryCode} tidak ditemukan.`);
      const weight = new Prisma.Decimal(item.weightKg);
      const price = new Prisma.Decimal(item.priceSnapshot);
      const subtotal = weight.mul(price);
      totalWeight = totalWeight.add(weight);
      totalAmount = totalAmount.add(subtotal);
      return { waste_category_id: id, weight_kg: weight, price_per_kg_snapshot: price, subtotal };
    });

    const when = new Date(Date.now() - dep.daysAgo * DAY_MS);

    await prisma.$transaction(async (tx) => {
      const deposit = await tx.deposit.create({
        data: {
          transaction_code: dep.code,
          nasabah_id: nasabahId,
          petugas_id: petugasId,
          total_weight_kg: totalWeight,
          total_amount: totalAmount,
          status: "COMPLETED",
          deposit_date: when,
          items: { create: items },
        },
      });

      // Riwayat mutasi saja; saldo awal nasabah sudah mencerminkan setoran ini.
      await tx.balanceMutation.create({
        data: {
          user_id: nasabahId,
          reference_type: "DEPOSIT",
          reference_id: deposit.id,
          mutation_type: "CREDIT",
          amount: totalAmount,
          balance_before: new Prisma.Decimal(0),
          balance_after: totalAmount,
          created_at: when,
        },
      });

      // Simulasi perubahan harga: SMP-01 naik jadi Rp 4.500 sebelum SET-005 dibuat.
      if (dep.code === "SET-005") {
        await tx.wasteCategory.updateMany({
          where: { code: "SMP-01", current_price_per_kg: new Prisma.Decimal(4000) },
          data: { current_price_per_kg: new Prisma.Decimal(4500) },
        });
      }
    });
    created += 1;
  }
  return created;
}

async function seedWithdrawals(userIds: Map<string, string>): Promise<number> {
  const adminId = userIds.get("admin@banksampah.id");
  if (!adminId) throw new Error("Admin admin@banksampah.id tidak ditemukan.");

  let created = 0;
  for (const wd of SEED_WITHDRAWALS) {
    const existing = await prisma.withdrawal.findUnique({ where: { withdrawal_code: wd.code } });
    if (existing) continue;

    const nasabahId = userIds.get(wd.email);
    if (!nasabahId) throw new Error(`Nasabah ${wd.email} tidak ditemukan.`);

    const amount = new Prisma.Decimal(wd.amount);
    const requestedAt = new Date(Date.now() - wd.daysAgo * DAY_MS);
    const processedAt = new Date(requestedAt.getTime() + 60 * 60 * 1000);

    try {
      await prisma.$transaction(async (tx) => {
        const withdrawal = await tx.withdrawal.create({
          data: {
            withdrawal_code: wd.code,
            nasabah_id: nasabahId,
            amount,
            status: wd.status,
            requested_at: requestedAt,
            ...(wd.status !== "PENDING" && { approved_by: adminId, processed_at: processedAt }),
            ...(wd.rejectionReason && { rejection_reason: wd.rejectionReason }),
          },
        });

        // Hanya penarikan yang DISETUJUI memotong saldo dan mencatat mutasi DEBIT.
        if (wd.status === "APPROVED") {
          const updated = await tx.user.update({
            where: { id: nasabahId },
            data: { balance: { decrement: amount } }, // CHECK balance >= 0 di database menjaga
            select: { balance: true },
          });
          await tx.balanceMutation.create({
            data: {
              user_id: nasabahId,
              reference_type: "WITHDRAWAL",
              reference_id: withdrawal.id,
              mutation_type: "DEBIT",
              amount,
              balance_before: updated.balance.add(amount),
              balance_after: updated.balance,
              created_at: processedAt,
            },
          });
        }
      });
      created += 1;
    } catch (err) {
      log.warn({ operation: "seed_withdrawal", code: wd.code, err }, "Penarikan contoh gagal dibuat (saldo tidak cukup?)");
    }
  }
  return created;
}

async function main() {
  await logTimed(log, "seed_awal", async () => {
    const categories = await logTimed(log, "seed_waste_categories", seedWasteCategories);
    const userIds = await logTimed(log, "seed_users", seedUsers);
    const documents = await logTimed(log, "seed_documents", () => seedDocuments(userIds));
    const deposits = await logTimed(log, "seed_deposits", () => seedDeposits(userIds));
    const withdrawals = await logTimed(log, "seed_withdrawals", () => seedWithdrawals(userIds));
    log.info(
      { categories, users: userIds.size, newDocuments: documents, newDeposits: deposits, newWithdrawals: withdrawals },
      "Ringkasan seeder"
    );
  });
}

main()
  .catch(() => {
    // logTimed sudah mencatat detail error; cukup tandai proses gagal.
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());