/**
 * Skenario 10 (versi nyata): memasukkan subscription palsu ke DB lalu memicu notifikasi
 * lewat antrean sungguhan. Amati terminal `npm run worker`.
 *
 * Syarat: `npm run worker` sedang berjalan di terminal lain.
 * Jalankan: npm run verifikasi:subscription
 *           npm run verifikasi:subscription -- --cleanup   (hapus subscription palsu)
 *
 * Catatan: layanan push (misalnya FCM) yang menentukan balasan untuk endpoint palsu.
 * Jika dibalas 404/410 maka subscription dinonaktifkan; jika dibalas error lain,
 * job di-RETRY 3 kali lalu gagal permanen. Keduanya tercatat di log worker.
 */
import { createECDH, randomBytes } from "node:crypto";
import { prisma } from "../../lib/prisma";
import { enqueuePushNotification, closePushQueue } from "../../lib/queue";

const PREFIX = "https://fcm.googleapis.com/fcm/send/DEMO-INVALID-";

async function main() {
  if (process.argv.includes("--cleanup")) {
    const r = await prisma.pushSubscription.deleteMany({ where: { endpoint: { startsWith: PREFIX } } });
    console.log(`Dihapus ${r.count} subscription palsu.`);
    return;
  }

  const user = await prisma.user.findUnique({ where: { email: "dewi@mail.com" }, select: { id: true } });
  if (!user) throw new Error("Akun dewi@mail.com tidak ada. Jalankan npm run db:seed dulu.");

  // Kunci yang BENTUKNYA valid (agar enkripsi payload berjalan) tetapi tidak dikenal layanan push.
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  const sub = await prisma.pushSubscription.create({
    data: {
      user_id: user.id,
      endpoint: `${PREFIX}${Date.now()}`,
      p256dh_key: ecdh.getPublicKey().toString("base64url"),
      auth_key: randomBytes(16).toString("base64url"),
    },
  });
  console.log(`Subscription palsu dibuat: ${sub.endpoint}`);

  const jobId = `uji-subscription-${Date.now()}`;
  const ok = await enqueuePushNotification(
    { type: "DEPOSIT_VALIDATED", userId: user.id, title: "Uji Subscription Tidak Valid", body: "Notifikasi uji.", url: "/nasabah/dashboard" },
    jobId
  );
  console.log(ok ? `Job ${jobId} masuk antrean. Perhatikan terminal worker...` : "Job GAGAL masuk antrean (Redis bermasalah?).");

  // Tunggu hingga 25 detik (3 percobaan + jeda 2 dan 4 detik) lalu laporkan keadaan subscription.
  for (let i = 0; i < 25; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    const now = await prisma.pushSubscription.findUnique({ where: { id: sub.id } });
    if (now && !now.is_active) break;
  }
  const final = await prisma.pushSubscription.findUnique({ where: { id: sub.id } });
  console.log(`\nKeadaan akhir subscription palsu: is_active = ${final?.is_active}`);
  console.log("Lihat log worker untuk 'Job failed, akan dicoba ulang' / 'Langganan kedaluwarsa (Gone), dinonaktifkan'.");
  console.log("Setoran/penarikan di database TIDAK terpengaruh oleh kegagalan ini.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePushQueue();
    await prisma.$disconnect();
  });
