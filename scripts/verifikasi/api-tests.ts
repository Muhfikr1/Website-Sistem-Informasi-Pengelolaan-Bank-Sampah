/**
 * Verifikasi otomatis skenario yang bisa diuji lewat HTTP langsung (tanpa UI):
 *   2  Validasi Lapis 2 (Zod -> 400) dan penolakan tanpa login/role salah (401/403)
 *   4  Setoran Kardus 4 kg untuk Dewi (HANYA dengan --with-deposit, karena mengubah data)
 *   7  Penarikan Rp 50.000 oleh Siti (saldo Rp 25.000) ditolak, saldo tetap utuh
 *   8  Harga transaksi lama (SET-002) tetap Rp 2.500/kg walau harga kategori berubah
 *   9  Dokumen privat: nasabah lain dan petugas -> 403; pemilik dan admin -> diizinkan
 *
 * Syarat: `npm run dev` (atau `npm start`) sedang berjalan, dan data hasil `npm run db:seed`.
 * Jalankan: npm run verifikasi:api
 *           npm run verifikasi:api -- --with-deposit
 *           APP_URL=https://situs-anda.vercel.app npm run verifikasi:api
 */
import { prisma } from "../../lib/prisma";

const BASE = process.env.APP_URL ?? "http://localhost:3000";
const PASSWORD = "password123";
const WITH_DEPOSIT = process.argv.includes("--with-deposit");

let failures = 0;
function report(ok: boolean, title: string, detail: string) {
  if (!ok) failures += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${title}\n      ${detail}\n`);
}

async function login(email: string): Promise<string> {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  if (!res.ok) throw new Error(`Login ${email} gagal (${res.status}): ${await res.text()}`);
  const cookies = res.headers.getSetCookie().map((c) => c.split(";")[0]);
  if (cookies.length === 0) throw new Error(`Login ${email} tidak mengembalikan cookie sesi.`);
  return cookies.join("; ");
}

async function post(path: string, body: unknown, cookie?: string) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(cookie && { Cookie: cookie }) },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

async function getStatus(path: string, cookie: string) {
  const res = await fetch(`${BASE}${path}`, { headers: { Cookie: cookie }, redirect: "manual" });
  return res.status;
}

async function balanceOf(email: string): Promise<number> {
  const u = await prisma.user.findUniqueOrThrow({ where: { email }, select: { balance: true } });
  return Number(u.balance);
}

async function main() {
  console.log(`\nVerifikasi API terhadap ${BASE}\n`);

  const [budi, siti, dewi, petugas, admin] = await Promise.all(
    ["budi@mail.com", "siti@mail.com", "dewi@mail.com", "petugas1@banksampah.id", "admin@banksampah.id"].map(login)
  );

  // ---------------- Skenario 2 ----------------
  const bad1 = await post("/api/deposits", { nasabah_id: "x", items: [{ waste_category_id: "y", weight_kg: "-2" }] }, petugas);
  report(bad1.status === 400, "S2  POST /api/deposits berat -2 kg (tanpa lewat UI)", `status ${bad1.status}, pesan: ${bad1.json.error}`);

  const bad2 = await post("/api/withdrawals", { amount: "abc" }, siti);
  report(bad2.status === 400, "S2  POST /api/withdrawals nominal 'abc'", `status ${bad2.status}, field: ${bad2.json.field}, pesan: ${bad2.json.error}`);

  const noLogin = await post("/api/deposits", {});
  report(noLogin.status === 401, "S2  POST /api/deposits tanpa login", `status ${noLogin.status}`);

  const wrongRole = await post("/api/deposits", {}, budi);
  report(wrongRole.status === 403, "S2  POST /api/deposits sebagai nasabah", `status ${wrongRole.status}`);

  // ---------------- Skenario 7 ----------------
  const sitiBefore = await balanceOf("siti@mail.com");
  const over = await post("/api/withdrawals", { amount: "50000" }, siti);
  const sitiAfter = await balanceOf("siti@mail.com");
  report(
    over.status === 422 && sitiAfter === sitiBefore,
    "S7  Siti mengajukan Rp 50.000 (saldo Rp 25.000)",
    `status ${over.status}; saldo sebelum ${sitiBefore}, sesudah ${sitiAfter}; pesan: ${over.json.error}`
  );

  // ---------------- Skenario 8 (baca saja) ----------------
  const item = await prisma.depositItem.findFirstOrThrow({
    where: { deposit: { transaction_code: "SET-002" } },
    include: { waste_category: { select: { code: true, current_price_per_kg: true } } },
  });
  const snap = Number(item.price_per_kg_snapshot);
  const sub = Number(item.subtotal);
  report(
    snap === 2500 && sub === 25000,
    "S8  Riwayat SET-002 milik Siti tetap Rp 2.500/kg dan Rp 25.000",
    `snapshot ${snap}, subtotal ${sub}; harga kategori ${item.waste_category.code} SAAT INI ${Number(item.waste_category.current_price_per_kg)}`
  );

  // ---------------- Skenario 9 ----------------
  const docSiti = await prisma.userDocument.findFirstOrThrow({ where: { user: { email: "siti@mail.com" }, document_type: "KTP" } });
  const docCv = await prisma.userDocument.findFirstOrThrow({ where: { user: { email: "petugas1@banksampah.id" }, document_type: "CV" } });
  const s1 = await getStatus(`/documents/${docSiti.id}/view`, budi);
  const s2 = await getStatus(`/documents/${docCv.id}/view`, budi);
  const s3 = await getStatus(`/documents/${docSiti.id}/view`, siti);
  const s4 = await getStatus(`/documents/${docSiti.id}/view`, admin);
  report(s1 === 403, "S9  Budi membuka KTP Siti", `status ${s1}`);
  report(s2 === 403, "S9  Budi membuka CV Petugas", `status ${s2}`);
  const note = (st: number) =>
    st === 404 ? " - PERINGATAN: berkas belum ada di Storage, jalankan npm run db:seed" : " (bukan 401/403 = diizinkan)";
  report(s3 !== 401 && s3 !== 403, "S9  Siti (pemilik) membuka KTP-nya sendiri", `status ${s3}${note(s3)}`);
  report(s4 !== 401 && s4 !== 403, "S9  Admin membuka KTP Siti", `status ${s4}${note(s4)}`);

  // ---------------- Skenario 4 (mengubah data) ----------------
  if (WITH_DEPOSIT) {
    const kardus = await prisma.wasteCategory.findUniqueOrThrow({ where: { code: "SMP-02" } });
    const dewiUser = await prisma.user.findUniqueOrThrow({ where: { email: "dewi@mail.com" } });
    const before = await balanceOf("dewi@mail.com");
    const res = await post("/api/deposits", { nasabah_id: dewiUser.id, items: [{ waste_category_id: kardus.id, weight_kg: "4" }] }, petugas);
    const after = await balanceOf("dewi@mail.com");
    report(
      res.status === 201 && Number(res.json.deposit?.totalAmount) === 10000 && after - before === 10000,
      "S4  Setoran Kardus 4 kg untuk Dewi",
      `status ${res.status}; total server ${res.json.deposit?.totalAmount}; saldo ${before} -> ${after}; notifikasi masuk antrean: ${res.json.notificationQueued}`
    );
  } else {
    console.log("(S4 dilewati karena mengubah data. Tambahkan --with-deposit untuk menjalankannya.)\n");
  }
  void dewi;

  console.log(failures === 0 ? "SEMUA PENGUJIAN LULUS." : `${failures} pengujian GAGAL.`);
  process.exitCode = failures === 0 ? 0 : 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
