/**
 * Script Verifikasi Otomatis PostgreSQL CHECK Constraints (Validasi Lapis 3).
 * Memastikan seluruh constraint integritas data terpasang di PostgreSQL dan
 * database menolak insert/update nilai negatif, nol, atau di luar batas.
 *
 * Jalankan: npx tsx scripts/verify-constraints.ts
 */
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

function loadEnvIfMissing() {
  if (process.env.DATABASE_URL) return;
  for (const file of [".env.local", ".env"]) {
    const filePath = path.join(process.cwd(), file);
    if (!fs.existsSync(filePath)) continue;
    const content = fs.readFileSync(filePath, "utf8");
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eqIdx = line.indexOf("=");
      if (eqIdx === -1) continue;
      const key = line.slice(0, eqIdx).trim();
      let val = line.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

loadEnvIfMissing();

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DIRECT_URL || process.env.DATABASE_URL,
    },
  },
});

const EXPECTED_CONSTRAINTS = [
  { table: "users", name: "check_users_balance_non_negative" },
  { table: "user_documents", name: "check_user_documents_size_bytes" },
  { table: "waste_categories", name: "check_waste_categories_price_positive" },
  { table: "deposits", name: "check_deposits_weight_and_amount_positive" },
  { table: "deposit_items", name: "check_deposit_items_values_positive" },
  { table: "withdrawals", name: "check_withdrawals_amount_positive" },
  { table: "balance_mutations", name: "check_balance_mutations_positive_after" },
];

interface ConstraintRow {
  table_name: string;
  constraint_name: string;
  definition: string;
}

class RollbackTestTransaction extends Error {
  constructor() {
    super("ROLLBACK_TEST_TRANSACTION");
  }
}

function isCheckConstraintError(err: unknown, expectedConstraint: string): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes("23514") || msg.includes(expectedConstraint);
}

async function main() {
  console.log("=== VERIFIKASI POSTGRESQL CHECK CONSTRAINTS (VALIDASI LAPIS 3) ===\n");

  // 1. Verifikasi keberadaan seluruh CHECK constraints di katalog PostgreSQL
  const rows = await prisma.$queryRaw<ConstraintRow[]>`
    SELECT
      rel.relname AS table_name,
      con.conname AS constraint_name,
      pg_get_constraintdef(con.oid) AS definition
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND con.contype = 'c'
    ORDER BY rel.relname, con.conname;
  `;

  const foundSet = new Set(rows.map((r) => `${r.table_name}.${r.constraint_name}`));

  let missingCount = 0;
  for (const expected of EXPECTED_CONSTRAINTS) {
    const key = `${expected.table}.${expected.name}`;
    const match = rows.find(
      (r) => r.table_name === expected.table && r.constraint_name === expected.name
    );
    if (foundSet.has(key) && match) {
      console.log(`[OK] ${key} -> ${match.definition}`);
    } else {
      console.error(`[GAGAL] Constraint ${key} TIDAK DITEMUKAN di PostgreSQL!`);
      missingCount++;
    }
  }

  if (missingCount > 0) {
    throw new Error(`${missingCount} CHECK constraint belum terpasang di database.`);
  }

  console.log("\n--- Menguji Penolakan Data Tidak Valid via Transaksi Terisolasi ---\n");

  // 2. Uji penolakan langsung di PostgreSQL (semua operasi dibatalkan via rollback)
  const testResults: Array<{ label: string; passed: boolean }> = [];

  try {
    await prisma.$transaction(async (tx) => {
      // Ambil 1 user & 1 waste_category yang ada untuk referensi FK
      const sampleUser = await tx.user.findFirst({ select: { id: true } });
      const sampleCategory = await tx.wasteCategory.findFirst({ select: { id: true } });

      if (!sampleUser || !sampleCategory) {
        throw new Error(
          "Database belum memiliki data seed user/waste_category untuk pengujian FK."
        );
      }

      const assertRejected = async (
        label: string,
        constraintName: string,
        fn: () => Promise<unknown>
      ) => {
        await tx.$executeRawUnsafe("SAVEPOINT sp_test");
        try {
          await fn();
          await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT sp_test");
          console.error(`[GAGAL] ${label}: Database tidak menolak input tidak valid!`);
          testResults.push({ label, passed: false });
        } catch (err) {
          await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT sp_test");
          if (isCheckConstraintError(err, constraintName)) {
            console.log(`[OK] ${label} (ditolak oleh ${constraintName})`);
            testResults.push({ label, passed: true });
          } else {
            const msg = err instanceof Error ? err.message : String(err);
            console.error(`[GAGAL] ${label}: Error tak terduga -> ${msg}`);
            testResults.push({ label, passed: false });
          }
        }
      };

      // Test 1: Update saldo user menjadi negatif (-1000)
      await assertRejected(
        "Update users.balance = -1000",
        "check_users_balance_non_negative",
        () =>
          tx.$executeRawUnsafe(
            `UPDATE "users" SET "balance" = -1000 WHERE "id" = $1`,
            sampleUser.id
          )
      );

      // Test 2: Insert user_documents dengan size_bytes = 0 dan > 5MB
      await assertRejected(
        "Insert user_documents.size_bytes = 0",
        "check_user_documents_size_bytes",
        () =>
          tx.$executeRawUnsafe(
            `INSERT INTO "user_documents" ("id", "user_id", "document_type", "original_name", "storage_bucket", "storage_object_key", "mime_type", "size_bytes", "updated_at")
             VALUES (gen_random_uuid()::text, $1, 'KTP', 'test.pdf', 'private-documents', 'test/key.pdf', 'application/pdf', 0, NOW())`,
            sampleUser.id
          )
      );

      // Test 3: Update waste_categories.current_price_per_kg = 0
      await assertRejected(
        "Update waste_categories.current_price_per_kg = 0",
        "check_waste_categories_price_positive",
        () =>
          tx.$executeRawUnsafe(
            `UPDATE "waste_categories" SET "current_price_per_kg" = 0 WHERE "id" = $1`,
            sampleCategory.id
          )
      );

      // Test 4: Insert deposits dengan total_weight_kg = 0
      await assertRejected(
        "Insert deposits.total_weight_kg = 0",
        "check_deposits_weight_and_amount_positive",
        () =>
          tx.$executeRawUnsafe(
            `INSERT INTO "deposits" ("id", "transaction_code", "nasabah_id", "petugas_id", "total_weight_kg", "total_amount", "updated_at")
             VALUES (gen_random_uuid()::text, 'TEST-CHK-001', $1, $1, 0, 5000, NOW())`,
            sampleUser.id
          )
      );

      // Test 5: Insert deposit_items dengan weight_kg = -1.5
      // Pertama buat deposit valid di dalam transaksi ini untuk FK deposit_items
      const tempDepositId = `test-dep-${Date.now()}`;
      await tx.$executeRawUnsafe(
        `INSERT INTO "deposits" ("id", "transaction_code", "nasabah_id", "petugas_id", "total_weight_kg", "total_amount", "updated_at")
         VALUES ($1, $2, $3, $3, 1.00, 4000.00, NOW())`,
        tempDepositId,
        `TEST-DEP-${Date.now()}`,
        sampleUser.id
      );

      await assertRejected(
        "Insert deposit_items.weight_kg = -1.5",
        "check_deposit_items_values_positive",
        () =>
          tx.$executeRawUnsafe(
            `INSERT INTO "deposit_items" ("id", "deposit_id", "waste_category_id", "weight_kg", "price_per_kg_snapshot", "subtotal")
             VALUES (gen_random_uuid()::text, $1, $2, -1.5, 4000, 4000)`,
            tempDepositId,
            sampleCategory.id
          )
      );

      // Test 6: Insert withdrawals dengan amount = 0
      await assertRejected(
        "Insert withdrawals.amount = 0",
        "check_withdrawals_amount_positive",
        () =>
          tx.$executeRawUnsafe(
            `INSERT INTO "withdrawals" ("id", "withdrawal_code", "nasabah_id", "amount")
             VALUES (gen_random_uuid()::text, 'TEST-WD-001', $1, 0)`,
            sampleUser.id
          )
      );

      // Test 7: Insert balance_mutations dengan balance_after = -500
      await assertRejected(
        "Insert balance_mutations.balance_after = -500",
        "check_balance_mutations_positive_after",
        () =>
          tx.$executeRawUnsafe(
            `INSERT INTO "balance_mutations" ("id", "user_id", "reference_type", "reference_id", "mutation_type", "amount", "balance_before", "balance_after")
             VALUES (gen_random_uuid()::text, $1, 'WITHDRAWAL', 'test-ref', 'DEBIT', 1000, 500, -500)`,
            sampleUser.id
          )
      );

      // Rollback seluruh transaksi agar database tetap bersih 100%
      throw new RollbackTestTransaction();
    }, { maxWait: 10000, timeout: 30000 });
  } catch (err) {
    if (!(err instanceof RollbackTestTransaction)) {
      throw err;
    }
  }

  const failed = testResults.filter((t) => !t.passed);
  console.log("\n============================================================");
  if (failed.length > 0) {
    console.error(`GAGAL: ${failed.length} dari ${testResults.length} pengujian constraint gagal.`);
    process.exitCode = 1;
  } else {
    console.log(
      `SUKSES: Seluruh ${testResults.length} pengujian CHECK constraint PostgreSQL lolos 100%!`
    );
  }
}

main()
  .catch((err) => {
    console.error("Error saat verifikasi constraint:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
