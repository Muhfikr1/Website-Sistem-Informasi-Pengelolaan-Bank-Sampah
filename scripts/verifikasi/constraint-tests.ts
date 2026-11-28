/**
 * Skenario 3: Validasi Lapis 3 (CHECK constraint PostgreSQL).
 * Mencoba melanggar tiap constraint lewat SQL langsung. Semua HARUS ditolak database.
 *
 * Jalankan: npm run verifikasi:constraint
 */
import { prisma } from "../../lib/prisma";

/** Dilempar sengaja agar transaksi uji SELALU dibatalkan (rollback), apa pun hasilnya. */
class RollbackOnly extends Error {}

interface Case {
  scenario: string;
  constraint: string;
  sql: string;
}

const CASES: Case[] = [
  {
    scenario: "Saldo nasabah negatif",
    constraint: "check_users_balance_non_negative",
    sql: `UPDATE users SET balance = -5000 WHERE email = 'budi@mail.com'`,
  },
  {
    scenario: "Harga sampah 0",
    constraint: "check_waste_categories_price_positive",
    sql: `UPDATE waste_categories SET current_price_per_kg = 0 WHERE code = 'SMP-01'`,
  },
  {
    scenario: "Berat setoran 0",
    constraint: "check_deposits_weight_and_amount_positive",
    sql: `UPDATE deposits SET total_weight_kg = 0 WHERE transaction_code = 'SET-001'`,
  },
  {
    scenario: "Berat rincian setoran negatif",
    constraint: "check_deposit_items_values_positive",
    sql: `UPDATE deposit_items SET weight_kg = -1 WHERE id = (SELECT id FROM deposit_items LIMIT 1)`,
  },
  {
    scenario: "Nominal penarikan 0",
    constraint: "check_withdrawals_amount_positive",
    sql: `UPDATE withdrawals SET amount = 0 WHERE withdrawal_code = 'WD-003'`,
  },
  {
    scenario: "Ukuran dokumen 6 MB (> 5 MB)",
    constraint: "check_user_documents_size_bytes",
    sql: `UPDATE user_documents SET size_bytes = 6000000 WHERE id = (SELECT id FROM user_documents LIMIT 1)`,
  },
  {
    scenario: "Saldo setelah mutasi negatif",
    constraint: "check_balance_mutations_positive_after",
    sql: `UPDATE balance_mutations SET balance_after = -1 WHERE id = (SELECT id FROM balance_mutations LIMIT 1)`,
  },
];

async function main() {
  let failed = 0;
  console.log("\nUji paksa CHECK constraint (semua query di bawah HARUS ditolak database)\n");

  for (const c of CASES) {
    let rejectedBy: string | null = null;
    try {
      // Dibungkus transaksi yang selalu di-rollback: jika constraint ternyata TIDAK ada,
      // query uji tidak akan mengubah data demo.
      await prisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(c.sql);
        throw new RollbackOnly();
      });
    } catch (err) {
      if (err instanceof RollbackOnly) {
        console.log(`${"FAIL"}  ${c.scenario}`);
        console.log(`      SQL        : ${c.sql}`);
        console.log("      Hasil      : QUERY BERHASIL (seharusnya ditolak!) - sudah di-rollback, data aman\n");
        failed += 1;
        continue;
      }
      const text = `${(err as Error).message} ${JSON.stringify((err as { meta?: unknown }).meta ?? {})}`;
      if (text.includes(c.constraint)) rejectedBy = c.constraint;
      else rejectedBy = `(ditolak, tetapi bukan oleh ${c.constraint}) ${text.slice(0, 120)}`;
    }

    const ok = rejectedBy === c.constraint;
    if (!ok) failed += 1;
    console.log(`${ok ? "PASS" : "FAIL"}  ${c.scenario}`);
    console.log(`      SQL        : ${c.sql}`);
    console.log(`      Hasil      : ${rejectedBy ? `DITOLAK oleh ${rejectedBy}` : "QUERY BERHASIL (seharusnya ditolak!)"}\n`);
  }

  console.log(failed === 0 ? "SEMUA constraint bekerja." : `${failed} constraint TIDAK bekerja. Periksa migrasi.`);
  process.exitCode = failed === 0 ? 0 : 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
