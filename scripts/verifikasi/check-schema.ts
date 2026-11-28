/**
 * Skenario 12: memeriksa bahwa database memiliki 8 tabel, relasi, dan 7 CHECK constraint.
 * Jalankan SETELAH `npx prisma migrate deploy` pada database bersih.
 *
 * Jalankan: npm run verifikasi:schema
 */
import { prisma } from "../../lib/prisma";

const TABLES = [
  "users",
  "user_documents",
  "waste_categories",
  "deposits",
  "deposit_items",
  "withdrawals",
  "balance_mutations",
  "push_subscriptions",
];

const CONSTRAINTS = [
  "check_users_balance_non_negative",
  "check_user_documents_size_bytes",
  "check_waste_categories_price_positive",
  "check_deposits_weight_and_amount_positive",
  "check_deposit_items_values_positive",
  "check_withdrawals_amount_positive",
  "check_balance_mutations_positive_after",
];

async function main() {
  const tables = await prisma.$queryRaw<{ table_name: string }[]>`
    SELECT table_name::text AS table_name FROM information_schema.tables WHERE table_schema = 'public'`;
  const constraints = await prisma.$queryRaw<{ conname: string }[]>`
    SELECT conname::text AS conname FROM pg_constraint WHERE contype = 'c'`;
  const fks = await prisma.$queryRaw<{ n: number }[]>`
    SELECT count(*)::int AS n FROM pg_constraint WHERE contype = 'f'`;

  const haveTables = new Set(tables.map((t) => t.table_name));
  const haveConstraints = new Set(constraints.map((c) => c.conname));
  let missing = 0;

  console.log("\nTabel (target 8):");
  for (const t of TABLES) {
    const ok = haveTables.has(t);
    if (!ok) missing += 1;
    console.log(`  ${ok ? "OK     " : "HILANG "} ${t}`);
  }
  console.log("\nCHECK constraint (target 7):");
  for (const c of CONSTRAINTS) {
    const ok = haveConstraints.has(c);
    if (!ok) missing += 1;
    console.log(`  ${ok ? "OK     " : "HILANG "} ${c}`);
  }
  console.log(`\nForeign key terdeteksi: ${Number(fks[0].n)}`);
  console.log(missing === 0 ? "\nSKEMA LENGKAP." : `\n${missing} item hilang. Migrasi belum lengkap.`);
  process.exitCode = missing === 0 ? 0 : 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
