/**
 * Mengembalikan data DEMO ke keadaan awal Bab 8 supaya 12 skenario bisa diulang
 * (misalnya saldo Dewi kembali Rp 30.000 sebelum Skenario 4).
 *
 * YANG DISENTUH (hanya milik 5 akun nasabah contoh):
 *   - setoran, rincian setoran, penarikan, dan mutasi saldo mereka -> dihapus
 *   - saldo mereka -> dikembalikan ke saldo awal Bab 8.2
 *   - harga SMP-01 -> Rp 4.000, SMP-02 -> Rp 2.500
 *   - subscription push palsu skenario 10 -> dihapus
 * Setelah itu jalankan `npm run db:seed` untuk membuat ulang SET-001..005 dan WD-001..003.
 *
 * AMAN: tanpa --yes hanya menampilkan rencana (dry-run).
 * PERINGATAN: database Supabase dipakai bersama tim. Beri tahu rekan sebelum menjalankan dengan --yes.
 *
 * Jalankan: npm run demo:reset            (dry-run)
 *           npm run demo:reset -- --yes   (benar-benar mengubah data)
 */
import { prisma } from "../lib/prisma";

const INITIAL_BALANCE: Record<string, number> = {
  "budi@mail.com": 45000,
  "siti@mail.com": 25000,
  "andi@mail.com": 36000,
  "dewi@mail.com": 30000,
  "hendra@mail.com": 31250,
};

async function main() {
  const apply = process.argv.includes("--yes");
  const emails = Object.keys(INITIAL_BALANCE);
  const users = await prisma.user.findMany({ where: { email: { in: emails } }, select: { id: true, email: true, balance: true } });
  const ids = users.map((u) => u.id);

  const [deposits, withdrawals, mutations, fakeSubs] = await Promise.all([
    prisma.deposit.count({ where: { nasabah_id: { in: ids } } }),
    prisma.withdrawal.count({ where: { nasabah_id: { in: ids } } }),
    prisma.balanceMutation.count({ where: { user_id: { in: ids } } }),
    prisma.pushSubscription.count({ where: { endpoint: { startsWith: "https://fcm.googleapis.com/fcm/send/DEMO-INVALID-" } } }),
  ]);

  console.log(`\nMode: ${apply ? "TERAPKAN (--yes)" : "DRY-RUN (tidak mengubah apa pun)"}\n`);
  console.log(`Akan dihapus : ${deposits} setoran, ${withdrawals} penarikan, ${mutations} mutasi saldo, ${fakeSubs} subscription palsu`);
  for (const u of users) {
    console.log(`Saldo ${u.email.padEnd(18)}: ${Number(u.balance)} -> ${INITIAL_BALANCE[u.email]}`);
  }
  console.log("Harga        : SMP-01 -> 4000, SMP-02 -> 2500\n");

  if (!apply) {
    console.log("Tidak ada perubahan. Tambahkan --yes untuk menerapkan, lalu jalankan npm run db:seed.");
    return;
  }

  await prisma.$transaction(async (tx) => {
    await tx.depositItem.deleteMany({ where: { deposit: { nasabah_id: { in: ids } } } });
    await tx.deposit.deleteMany({ where: { nasabah_id: { in: ids } } });
    await tx.withdrawal.deleteMany({ where: { nasabah_id: { in: ids } } });
    await tx.balanceMutation.deleteMany({ where: { user_id: { in: ids } } });
    await tx.pushSubscription.deleteMany({ where: { endpoint: { startsWith: "https://fcm.googleapis.com/fcm/send/DEMO-INVALID-" } } });
    for (const u of users) {
      await tx.user.update({ where: { id: u.id }, data: { balance: INITIAL_BALANCE[u.email] } });
    }
    await tx.wasteCategory.updateMany({ where: { code: "SMP-01" }, data: { current_price_per_kg: 4000 } });
    await tx.wasteCategory.updateMany({ where: { code: "SMP-02" }, data: { current_price_per_kg: 2500 } });
  });
  console.log("Selesai. Sekarang jalankan: npm run db:seed");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
