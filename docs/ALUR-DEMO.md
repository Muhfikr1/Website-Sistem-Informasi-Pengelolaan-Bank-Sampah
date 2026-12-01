# Alur Demo Live: 12 Skenario

Panduan peragaan untuk presentasi akhir. Urutannya sudah disusun mengikuti **ketergantungan data** antarskenario, jadi ikuti nomor urut di bawah, bukan urutan Bab 9. Perkiraan total: **28 menit** (belum termasuk tanya jawab).

## 1. Ringkasan urutan

| Urut | Skenario | Menit | Pembawa (usulan, sesuaikan) | Akun |
|---|---|---|---|---|
| 0 | Pembuka: halaman utama dan diagram arsitektur | 2 | Orang 2 | pengunjung |
| 1 | S1 Validasi Lapis 1 (form di browser) | 2 | Orang 2 | `petugas1@banksampah.id` |
| 2 | S2 Validasi Lapis 2 (cURL ke API) | 2 | Orang 1 | `petugas1@banksampah.id`, `budi@mail.com` |
| 3 | S3 Validasi Lapis 3 (SQL ke database) | 1,5 | Orang 1 | SQL Editor |
| 4 | S4 Setoran Kardus 4 kg dan S5 notifikasi push (satu rangkaian) | 4 | Orang 3 | petugas, lalu `dewi@mail.com` |
| 5 | S6 Admin menyetujui `WD-003` | 3 | Orang 1 | `admin@banksampah.id`, `andi@mail.com` |
| 6 | S7 Penarikan melebihi saldo | 1,5 | Orang 3 | `siti@mail.com` |
| 7 | S8 Harga berubah, riwayat tetap | 2,5 | Orang 2 | admin, lalu `siti@mail.com` |
| 8 | S9 Proteksi dokumen privat | 2,5 | Orang 1 | `budi@mail.com`, `siti@mail.com`, admin |
| 9 | S10 Langganan push kedaluwarsa | 1,5 | Orang 3 | terminal |
| 10 | S11 Log tanpa data sensitif | 1,5 | Orang 3 | terminal |
| 11 | S12 Migrasi di database kosong dan worker terpisah | 3 | Orang 1 | terminal |
| 12 | Penutup: daftar fitur dan keterbatasan (README) | 1 | Orang 2 | - |

**Aturan urutan yang tidak boleh dilanggar**

- **S4 sebelum S8.** S4 memakai harga Kardus lama (Rp 2.500/kg); S8 mengubahnya menjadi Rp 3.500.
- **S5 menyatu dengan S4.** Notifikasi muncul tepat setelah petugas menyimpan setoran.
- **S6 butuh notifikasi aktif di browser Andi** (dipasang sebelum demo, lihat bagian 3).
- **S12 memakai database kosong terpisah (Docker)**, bukan database demo. Jangan jalankan di database bersama tim.

## 2. Persiapan

### 2.1 H-1 (sehari sebelum)

Dilakukan satu kali di komputer yang dipakai untuk presentasi.

```powershell
git checkout main
git pull origin main
npm install
npx tsx --env-file=.env scripts/check-infra.ts       # semua baris harus OK
npx tsx --env-file=.env scripts/setup-storage.ts     # bucket ada, bucket privat tidak bocor
```

Pastikan **semua PR sudah ter-merge** (terutama migrasi dasar `20261028000000_init`, tanpa itu S12 gagal) dan Redis hidup. Lalu latihan penuh sekali, mengikuti urutan di bagian 4.

### 2.2 30 menit sebelum tampil

**Beri tahu tim sebelum menjalankan reset**, karena database Supabase dipakai bersama.

```powershell
npm run demo:reset                 # dry-run: hanya menampilkan rencana
npm run demo:reset -- --yes        # menerapkan: hapus setoran/penarikan demo, kembalikan saldo dan harga
npm run db:seed                    # isi ulang setoran SET-001..SET-005 dan WD-001..WD-003
```

Reset **tidak** menghapus langganan push browser yang asli, jadi notifikasi yang sudah diaktifkan tetap berlaku. Setelah itu uji tanpa server:

```powershell
npm run verifikasi:schema
npm run verifikasi:constraint
npm run verifikasi:log
```

Lalu nyalakan aplikasi dalam mode produksi (lebih stabil dan cepat dari `dev`). **Jangan menjalankan `npm run verifikasi:api -- --with-deposit` sekarang**, karena itu membuat setoran baru yang mengubah saldo Dewi; kalau sudah terlanjur, ulangi reset.

| Terminal | Perintah | Fungsi |
|---|---|---|
| T1 | `npm run build` lalu `npm run start` | Server web |
| T2 | `npm run worker` | Worker notifikasi. Tunggu log `Worker siap menerima job` |
| T3 | (kosong) | Untuk S2, S10, S11, S12 |

```powershell
npm run verifikasi:api       # di T3, server harus hidup: semua baris harus PASS
```

## 3. Browser, akun, dan notifikasi

Pakai **jendela yang terpisah** supaya sesi tidak saling menimpa. Aktifkan notifikasi **sebelum** demo.

| Jendela | Akun | Peran dalam demo |
|---|---|---|
| Chrome profil A | `dewi@mail.com` | Menerima notifikasi S5. Buka `http://localhost:3000`, klik **Aktifkan Notifikasi**, pilih **Izinkan** |
| Edge (atau Chrome profil B) | `andi@mail.com` | Menerima notifikasi S6. Aktifkan notifikasi dengan cara yang sama |
| Chrome profil C | `admin@banksampah.id` | S6, S8 |
| Jendela Incognito | `petugas1@banksampah.id` | S1, S4. Peran ini tidak butuh notifikasi |

Uji bahwa kedua browser nasabah menerima notifikasi:

```powershell
npx tsx --env-file=.env scripts/send-test-push.ts dewi@mail.com
npx tsx --env-file=.env scripts/send-test-push.ts andi@mail.com
```

Pastikan Windows tidak dalam mode **Jangan ganggu** (Focus assist), kalau tidak notifikasi tidak tampil. Siapkan juga satu tab **Supabase SQL Editor** yang sudah terbuka.

## 4. Peragaan per skenario

Format tiap skenario: **Langkah**, **Hasil yang harus terlihat**, dan **Cadangan** kalau ada yang gagal. Semua kata sandi: `password123`.

### Pembuka (2 menit)

Buka `http://localhost:3000` (belum login). Tunjukkan 7 elemen halaman utama: profil, jenis dan harga sampah dengan foto, prosedur, jadwal, lokasi, dan tombol daftar. Lalu tampilkan diagram arsitektur dari README (bagian 7): *UI, Route Handler, PostgreSQL, Redis (BullMQ), worker, Web Push*. **Pesan kunci:** "Setoran tersimpan dulu dengan aman, notifikasi menyusul lewat antrean."

### S1: Validasi Lapis 1, form di browser (2 menit)

1. Masuk sebagai petugas (Incognito), buka **Catat Setoran**.
2. Pilih nasabah **Dewi Lestari**, jenis **Kardus**, ketik berat `-2`.
3. Buka DevTools (F12), tab **Network**, lalu klik di luar kolom.

**Hasil:** pesan merah *"Berat harus > 0, maksimal 2 desimal (pakai titik)."*, tombol **Simpan Setoran** nonaktif disertai petunjuk, dan **tidak ada request** di tab Network.

Lanjutan: buka **Profil dan CV**, pilih berkas 10 MB. Buat berkas uji dengan `fsutil file createnew "$env:TEMP\besar-10mb.pdf" 10485760`. **Hasil:** pesan *"Ukuran berkas ... melebihi batas maksimal 5 MB."* tanpa mengirim apa pun.

**Pesan kunci:** "Lapis pertama hanya kenyamanan; keamanannya ada di lapis berikutnya."

### S2: Validasi Lapis 2, cURL ke API (2 menit)

Tunjukkan bahwa server tetap menolak walau form dilewati. Di **T3** (PowerShell, pakai `curl.exe`):

```powershell
'{"email":"petugas1@banksampah.id","password":"password123"}' | Set-Content -Encoding ascii "$env:TEMP\login-petugas.json"
curl.exe -c "$env:TEMP\ck-petugas.txt" -H "Content-Type: application/json" --data-binary "@$env:TEMP\login-petugas.json" http://localhost:3000/api/auth/login

'{"nasabah_id":"x","items":[{"waste_category_id":"y","weight_kg":"-2"}]}' | Set-Content -Encoding ascii "$env:TEMP\setoran-buruk.json"
curl.exe -b "$env:TEMP\ck-petugas.txt" -H "Content-Type: application/json" --data-binary "@$env:TEMP\setoran-buruk.json" http://localhost:3000/api/deposits
```

**Hasil:** respons **400** berisi `{"error":"...","field":"items.0..."}`. Tunjukkan juga bahwa akun nasabah tidak boleh memakai endpoint petugas (**403**).

**Cadangan:** `npm run verifikasi:api` menjalankan semua pengujian ini otomatis (baris `PASS  S2 ...`).

### S3: Validasi Lapis 3, SQL ke database (1,5 menit)

Di **Supabase SQL Editor**. Catatan: id pengguna berbentuk UUID, jadi `WHERE id = 1` di Bab 9 tidak berlaku; pakai email.

```sql
UPDATE users SET balance = -5000 WHERE email = 'budi@mail.com';
```

**Hasil:** galat `new row for relation "users" violates check constraint "check_users_balance_non_negative"`. Saldo Budi tidak berubah. **Cadangan:** `npm run verifikasi:constraint`.

**Pesan kunci:** "Tiga lapis bekerja sendiri-sendiri: kalau satu dilewati, yang berikutnya tetap menolak."

### S4 dan S5: Setoran dan notifikasi push (4 menit)

Taruh jendela Dewi (Chrome A) dan terminal T2 (worker) terlihat bersama jendela petugas.

1. Petugas (Incognito), **Catat Setoran**: nasabah **Dewi Lestari**, jenis **Kardus**, berat `4`, klik **Simpan Setoran**.
2. Ringkasan sukses muncul: total **Rp 10.000** (4 kg x Rp 2.500).
3. Lihat T2 (log worker memproses job) dan jendela Dewi.

**Hasil:**

- Saldo Dewi **Rp 30.000 menjadi Rp 40.000** (cek di dashboard Dewi; mutasi `DEPOSIT / CREDIT` tercatat).
- Browser Dewi menampilkan **notifikasi**; klik notifikasi itu, dashboard terbuka.
- Log worker menunjukkan job selesai.

**Cadangan:** jika notifikasi tidak muncul, buktikan jalurnya dengan `npx tsx --env-file=.env scripts/send-test-push.ts dewi@mail.com`, dan tunjukkan bahwa saldo serta mutasi sudah benar (itu inti transaksinya). Cek `Do not disturb` Windows.

### S6: Admin menyetujui WD-003 (3 menit)

1. Admin (Chrome C), **Penarikan Saldo**, cari `WD-003` (Andi Wijaya, Rp 15.000, menunggu).
2. Klik **Setujui**, konfirmasi di modal (tekan **Esc** sekali untuk menunjukkan modal bisa ditutup keyboard, lalu buka lagi).
3. Lihat jendela Andi (Edge) dan dashboardnya.

**Hasil:** status menjadi **Disetujui**; saldo Andi **Rp 36.000 menjadi Rp 21.000**; mutasi `DEBIT` Rp 15.000 tercatat; Andi menerima **notifikasi** persetujuan.

**Cadangan:** `send-test-push.ts andi@mail.com` untuk membuktikan notifikasi; tunjukkan mutasi di dashboard Andi.

### S7: Penarikan melebihi saldo (1,5 menit)

1. Masuk sebagai Siti (saldo Rp 25.000), buka **Penarikan Saldo**.
2. Ajukan penarikan `50000`.

**Hasil:** ditolak dengan pesan saldo tidak mencukupi; saldo tetap **Rp 25.000** dan tidak ada pengajuan baru. **Cadangan:** `npm run verifikasi:api` (baris S7).

### S8: Harga berubah, riwayat tidak berubah (2,5 menit)

1. Admin, **Jenis dan Harga Sampah**, klik **Ubah** pada Kardus, ganti harga menjadi `3500`, **Simpan**.
2. Buka halaman utama `/` di tab lain: Kardus kini **Rp 3.500/kg**.
3. Masuk sebagai Siti, dashboard, riwayat setoran: `SET-002` tetap **Rp 2.500/kg** dan **Rp 25.000**.
4. Di SQL Editor, tampilkan buktinya:

```sql
SELECT wc.code, di.price_per_kg_snapshot AS harga_saat_setoran, wc.current_price_per_kg AS harga_sekarang
FROM deposit_items di JOIN waste_categories wc ON wc.id = di.waste_category_id
WHERE wc.code = 'SMP-02';
```

**Hasil:** `harga_saat_setoran` 2500, `harga_sekarang` 3500. **Pesan kunci:** "Harga dikunci per transaksi (`price_per_kg_snapshot`), jadi riwayat tidak berubah."

> Setelah S8, kembalikan harga Kardus ke `2500` (atau jalankan reset sesudah demo).

### S9: Proteksi dokumen privat (2,5 menit)

Ambil id dokumen di SQL Editor (id berbentuk UUID):

```sql
SELECT d.id, d.document_type, u.name, u.email
FROM user_documents d JOIN users u ON u.id = d.user_id
ORDER BY u.role, u.name;
```

| Siapa yang membuka | Dokumen | Hasil |
|---|---|---|
| Budi (login) | KTP milik Siti: `/documents/<id-ktp-siti>/view` | **403** |
| Budi (login) | CV milik petugas: `/documents/<id-cv-dimas>/view` | **403** |
| Siti (login) | KTP miliknya sendiri | Berkas terbuka (tautan bertanda tangan 5 menit) |
| Admin | Dokumen mana pun | Berkas terbuka |
| Tanpa login | Dokumen mana pun | **403** (halaman "ANDA HARUS LOGIN") |

Tambahan: alamat publik Supabase untuk bucket privat harus gagal (`Bucket not found`). **Cadangan:** `npm run verifikasi:api` (baris S9).

### S10: Langganan push kedaluwarsa (1,5 menit)

**Versi pasti, tanpa internet** (pakai ini sebagai peragaan utama). Di T3:

```powershell
npm run verifikasi:push
```

Skrip memakai pengirim tiruan: endpoint yang dibalas **410 (Gone)** membuat langganan **dinonaktifkan** (`is_active = false`), sedangkan balasan **500** tercatat sebagai gagal dan job akan **dicoba ulang** (maksimal 3 kali). Hasilnya selalu sama.

**Versi nyata, opsional** (butuh `npm run worker` hidup, Redis, dan internet):

```powershell
npm run verifikasi:subscription
```

Skrip menyisipkan langganan palsu untuk Dewi, memasukkan job ke antrean sungguhan, lalu menunggu hingga 25 detik. Amati **log worker** (T2): `Langganan kedaluwarsa (Gone), dinonaktifkan` atau `Job failed, akan dicoba ulang`. Layanan push (FCM) yang menentukan balasan untuk endpoint palsu, jadi hasilnya bisa berbeda antara dinonaktifkan dan dicoba ulang; keduanya tercatat di log dan **tidak memengaruhi** setoran atau penarikan. Bersihkan sesudahnya:

```powershell
npm run verifikasi:subscription -- --cleanup
```

Bukti SQL:

```sql
SELECT endpoint, is_active FROM push_subscriptions WHERE endpoint LIKE '%DEMO-INVALID-%';
```

**Pesan kunci:** "Langganan yang mati tidak membuat sistem macet: dinonaktifkan sekali, sisanya tetap berjalan."

### S11: Log tanpa data sensitif (1,5 menit)

Tunjukkan T1 (server) dan T2 (worker): log berformat JSON berisi `operation`, `userId`, dan `duration_ms`, **tanpa** kata sandi, token, atau cookie. Buktikan redaksinya:

```powershell
npm run verifikasi:log
```

### S12: Migrasi di database kosong dan worker terpisah (3 menit)

Prasyarat: migrasi dasar `20261028000000_init` sudah ada di `main`, dan Docker berjalan. Pakai database **terpisah**:

```powershell
docker run -d --name pg-demo -e POSTGRES_PASSWORD=pw -p 5433:5432 postgres:16
$env:DATABASE_URL = "postgresql://postgres:pw@localhost:5433/postgres"
$env:DIRECT_URL   = $env:DATABASE_URL
npx prisma migrate deploy
npm run verifikasi:schema
```

**Hasil:** kedua migrasi diterapkan, `verifikasi:schema` melaporkan **8 tabel**, **7 CHECK constraint**, dan relasi lengkap. Lalu tunjukkan bahwa worker adalah proses terpisah dari server web: T1 (`npm run start`) dan T2 (`npm run worker`) dua terminal berbeda.

Bersihkan setelahnya, **wajib** sebelum perintah lain supaya variabel tidak terbawa ke database demo:

```powershell
Remove-Item Env:DATABASE_URL, Env:DIRECT_URL
docker rm -f pg-demo
```

### Penutup (1 menit)

Tampilkan bagian **Fitur dan keterbatasan** di README. **Pesan kunci:** "Kami jujur soal batasannya: rate limit di memori, worker butuh proses sendiri, belum ada uji otomatis end-to-end."

## 5. Rencana cadangan

| Masalah | Tindakan |
|---|---|
| Notifikasi tidak muncul | Cek Focus assist Windows; jalankan `send-test-push.ts`; tunjukkan log worker dan saldo yang sudah benar |
| Redis atau worker mati | Setoran tetap tersimpan; nyalakan ulang `npm run worker`; job yang tertunda diproses ulang |
| Internet atau Supabase lambat | Jalankan skrip  yang relevan (misalnya `npm run verifikasi:api` atau `npm run verifikasi:push`) dan tunjukkan hasilnya; siapkan tangkapan layar tiap skenario |
| Halaman error saat tampil | Muat ulang; jika berulang, beralih ke skrip `verifikasi:*` |
| Terlanjur mengubah data | `npm run demo:reset -- --yes` lalu `npm run db:seed` (beri tahu tim) |

## 6. Setelah demo

```powershell
npm run demo:reset -- --yes
npm run db:seed
```

Kembalikan harga dan saldo ke kondisi awal, matikan server dan worker, lalu hapus berkas sementara di folder TEMP (`login-petugas.json`, `ck-petugas.txt`, `setoran-buruk.json`, `besar-10mb.pdf`).
