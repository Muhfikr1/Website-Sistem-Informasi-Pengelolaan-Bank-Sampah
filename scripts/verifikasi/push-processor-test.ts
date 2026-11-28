/**
 * Skenario 10 (versi pasti): penanganan subscription tidak valid dan job gagal.
 * Memakai fungsi pengirim TIRUAN, jadi hasilnya selalu sama dan tidak butuh internet.
 *
 *   - endpoint ".../gone"  -> dibalas 410 -> subscription harus DINONAKTIFKAN
 *   - endpoint ".../error" -> dibalas 500 -> harus tercatat gagal & job akan di-RETRY
 *
 * Jalankan: npm run verifikasi:push
 */
import { prisma } from "../../lib/prisma";
import { workerLogger } from "../../lib/logger";
import { processPushJob } from "../../worker/push-processor";

async function main() {
  const user = await prisma.user.findUnique({ where: { email: "dewi@mail.com" }, select: { id: true } });
  if (!user) throw new Error("Akun dewi@mail.com tidak ada. Jalankan npm run db:seed dulu.");

  const tag = Date.now();
  const gone = await prisma.pushSubscription.create({
    data: { user_id: user.id, endpoint: `https://uji.example/gone/${tag}`, p256dh_key: "x", auth_key: "x" },
  });
  const broken = await prisma.pushSubscription.create({
    data: { user_id: user.id, endpoint: `https://uji.example/error/${tag}`, p256dh_key: "x", auth_key: "x" },
  });

  const job = { type: "DEPOSIT_VALIDATED" as const, userId: user.id, title: "Uji", body: "Uji", url: "/nasabah/dashboard" };
  let verdict = "";

  try {
    // Pengirim tiruan: meniru balasan layanan push browser.
    await processPushJob(
      job,
      async (sub) => {
        if (sub.endpoint.includes("/gone/")) throw Object.assign(new Error("Gone"), { statusCode: 410 });
        throw Object.assign(new Error("Internal Server Error"), { statusCode: 500 });
      },
      workerLogger.child({ jobId: `uji-${tag}` })
    );
    verdict = "TIDAK melempar error (seharusnya melempar agar BullMQ melakukan retry)";
  } catch (err) {
    verdict = `melempar error -> BullMQ akan RETRY: "${(err as Error).message}"`;
  }

  const goneAfter = await prisma.pushSubscription.findUnique({ where: { id: gone.id } });
  const brokenAfter = await prisma.pushSubscription.findUnique({ where: { id: broken.id } });

  const okGone = goneAfter?.is_active === false;
  const okBroken = brokenAfter?.is_active === true && verdict.startsWith("melempar");
  console.log(`\n${okGone ? "PASS" : "FAIL"}  Subscription 410 dinonaktifkan (is_active = ${goneAfter?.is_active})`);
  console.log(`${okBroken ? "PASS" : "FAIL"}  Error 500 tidak menonaktifkan subscription dan ${verdict}`);

  await prisma.pushSubscription.deleteMany({ where: { id: { in: [gone.id, broken.id] } } });
  console.log("\n(data uji sudah dihapus lagi)");
  process.exitCode = okGone && okBroken ? 0 : 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
