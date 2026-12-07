# Bank Sampah Digital

Sistem informasi pengelolaan bank sampah. **Nasabah** menyetor sampah terpilah, **petugas** menimbang dan mencatatnya, lalu nilainya masuk otomatis ke saldo nasabah. **Admin** mengatur jenis dan harga sampah, menyetujui penarikan saldo, dan melihat laporan rekapitulasi. Nasabah menerima **notifikasi Web Push** saat setoran atau penarikan diproses.

[![CI](https://github.com/Muhfikr1/Website-Sistem-Informasi-Pengelolaan-Bank-Sampah/actions/workflows/ci.yml/badge.svg)](https://github.com/Muhfikr1/Website-Sistem-Informasi-Pengelolaan-Bank-Sampah/actions/workflows/ci.yml)

## Pemetaan daftar periksa (Bab 10)

| # | Syarat | Bagian |
|---|---|---|
| 1 | Petunjuk instalasi dan menjalankan proyek | [3. Instalasi dan menjalankan](#3-instalasi-dan-menjalankan) |
| 2 | `.env.example` lengkap tanpa kredensial asli | [4. Konfigurasi lingkungan](#4-konfigurasi-lingkungan-env) |
| 3 | Berkas migrasi, `prisma migrate deploy`, dan `prisma db seed` | [5. Database](#5-database-migrasi-dan-seed) |
| 4 | ERD 8 tabel, `price_per_kg_snapshot`, dan CHECK constraint | [6. ERD dan model data](#6-erd-dan-model-data) |
| 5 | Diagram arsitektur UI sampai notifikasi | [7. Arsitektur](#7-arsitektur) |
| 6 | Pembuatan kunci VAPID dan menjalankan worker | [8. Notifikasi push: VAPID dan worker](#8-notifikasi-push-vapid-dan-worker) |
| 7 | Daftar fitur selesai dan keterbatasan | [14. Fitur dan keterbatasan](#14-fitur-dan-keterbatasan) |

## Daftar isi

1. [Gambaran umum](#1-gambaran-umum)
2. [Teknologi](#2-teknologi)
3. [Instalasi dan menjalankan](#3-instalasi-dan-menjalankan)
4. [Konfigurasi lingkungan (.env)](#4-konfigurasi-lingkungan-env)
5. [Database: migrasi dan seed](#5-database-migrasi-dan-seed)
6. [ERD dan model data](#6-erd-dan-model-data)
7. [Arsitektur](#7-arsitektur)
8. [Notifikasi push: VAPID dan worker](#8-notifikasi-push-vapid-dan-worker)
9. [Keamanan](#9-keamanan)
10. [Pengujian 12 skenario](#10-pengujian-12-skenario)
11. [Kualitas kode](#11-kualitas-kode)
12. [Struktur proyek](#12-struktur-proyek)
13. [Deployment](#13-deployment)
14. [Fitur dan keterbatasan](#14-fitur-dan-keterbatasan)
15. [Tim](#15-tim)

---

## 1. Gambaran umum

| Peran | Yang bisa dilakukan |
|---|---|
| **Pengunjung** | Melihat halaman utama: profil, jenis dan harga sampah (dengan foto), prosedur setoran, jadwal, lokasi, dan mendaftar |
| **Nasabah** | Mendaftar dengan unggah KTP, melihat saldo, riwayat setoran dan mutasi (filter tanggal dan paginasi), mengajukan penarikan, mengaktifkan notifikasi |
| **Petugas** | Mencatat setoran beberapa jenis sampah sekaligus (harga dikunci saat transaksi), mengunggah CV |
| **Admin** | Mengelola pengguna dan petugas, jenis dan harga sampah (termasuk foto), menyetujui atau menolak penarikan, dan melihat laporan rekapitulasi |

Alur uang: `setoran dicatat petugas -> saldo nasabah bertambah -> nasabah mengajukan penarikan -> admin menyetujui -> saldo berkurang`. Setiap perubahan saldo tercatat di tabel `balance_mutations` sebagai jejak audit.

## 2. Teknologi

| Lapisan | Teknologi |
|---|---|
| Aplikasi web | Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS 4 |
| Database | PostgreSQL (Supabase) lewat Prisma 6 |
| Penyimpanan berkas | Supabase Storage: bucket publik `catalog`, bucket privat `private-documents` |
| Antrean dan notifikasi | BullMQ 6 + Redis (ioredis), `web-push` (VAPID), Service Worker |
| Keamanan dan validasi | `jose` (JWT), `bcryptjs`, `zod` 4 |
| Log | `pino` dengan redaksi data sensitif |
| Kualitas | ESLint 9, `eslint-plugin-jsx-a11y`, GitHub Actions |

## 3. Instalasi dan menjalankan

### 3.1 Prasyarat

- **Node.js 22.15 atau lebih baru** (LTS 22 disarankan). Skrip `dev`, `db:seed`, dan `worker` memakai opsi `--use-system-ca` yang tidak tersedia di Node 20.
- npm 10 atau lebih baru dan Git.
- Proyek **Supabase** (PostgreSQL dan Storage). Catat password database saat membuatnya.
- **Redis**, hanya untuk notifikasi push (lihat [bagian 8](#8-notifikasi-push-vapid-dan-worker)). Aplikasi tetap berjalan tanpa Redis; notifikasi saja yang tidak terkirim.

### 3.2 Dari nol sampai berjalan

```bash
# 1. Ambil kode dan pasang dependensi (postinstall otomatis menjalankan prisma generate)
git clone https://github.com/Muhfikr1/Website-Sistem-Informasi-Pengelolaan-Bank-Sampah.git
cd Website-Sistem-Informasi-Pengelolaan-Bank-Sampah
npm install

# 2. Siapkan konfigurasi, lalu isi semua nilainya (lihat bagian 4)
cp .env.example .env            # PowerShell: Copy-Item .env.example .env

# 3. Buat tabel di database kosong (lihat bagian 5; atau `npx prisma db push` untuk sinkronisasi cepat)
npx prisma migrate deploy

# 4. Buat bucket Storage (publik dan privat) dan uji bahwa bucket privat tidak bocor
npx tsx --env-file=.env scripts/setup-storage.ts

# 5. Isi data awal: akun demo, jenis sampah, setoran, penarikan, dan dokumen contoh
npx prisma db seed

# 6. (Opsional) Unggah foto katalog sampah ke bucket publik
npx tsx --env-file=.env scripts/seed-catalog.ts

# 7. Jalankan aplikasi
npm run dev
```

Buka http://localhost:3000 dan masuk dengan [akun demo](#akun-demo) di bawah. Untuk memeriksa bahwa semua layanan terhubung:

```bash
npx tsx --env-file=.env scripts/check-infra.ts
```

### 3.3 Perintah yang tersedia

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan di http://localhost:3000 |
| `npm run build` lalu `npm run start` | Build dan jalankan versi produksi |
| `npm run worker` | Worker notifikasi push (terminal terpisah) |
| `npm run db:seed` | Sama dengan `npx prisma db seed` |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | Pengecekan tipe |
| `npm run verifikasi:api`, `verifikasi:schema`, `verifikasi:constraint`, `verifikasi:log`, `verifikasi:push`, `verifikasi:subscription` | Pengujian 12 skenario ([bagian 10](#10-pengujian-12-skenario)) |
| `npm run demo:reset -- --yes` | Mengembalikan data demo ke kondisi awal (tanpa `--yes` hanya dry-run); lalu jalankan `npm run db:seed` |

### Akun demo

Semua akun memakai kata sandi **`password123`**. Data awal berasal dari seeder (`prisma/seed.ts`).

| Peran | Nama | Email | Saldo awal |
|---|---|---|---|
| Admin | Raka Pratama | `admin@banksampah.id` | - |
| Petugas | Dimas Saputra | `petugas1@banksampah.id` | - |
| Petugas | Rina Wulandari | `petugas2@banksampah.id` | - |
| Nasabah | Budi Santoso | `budi@mail.com` | Rp 25.000 |
| Nasabah | Siti Aminah | `siti@mail.com` | Rp 25.000 |
| Nasabah | Andi Wijaya | `andi@mail.com` | Rp 36.000 |
| Nasabah | Dewi Lestari | `dewi@mail.com` | Rp 30.000 |
| Nasabah | Hendra Gunawan | `hendra@mail.com` | Rp 31.250 |

## 4. Konfigurasi lingkungan (.env)

Salin `.env.example` menjadi `.env`. File `.env` berisi rahasia, sudah ada di `.gitignore`, dan **tidak boleh di-commit**. `.env.example` hanya berisi contoh tanpa kredensial asli.

| Variabel | Wajib | Isi | Dipakai oleh |
|---|---|---|---|
| `DATABASE_URL` | Ya | String koneksi **pooler** Supabase (port 6543, berakhiran `?pgbouncer=true`) | Aplikasi dan worker |
| `DIRECT_URL` | Ya | String koneksi **session** (port 5432) | `prisma migrate` |
| `NEXT_PUBLIC_SUPABASE_URL` | Ya | `https://[PROJECT-REF].supabase.co` | Storage |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Disarankan | Kunci anon atau publishable (boleh publik) | Uji kebocoran bucket |
| `SUPABASE_SERVICE_ROLE_KEY` | Ya | Kunci service_role atau secret (**sangat rahasia**, hanya di server) | Unggah dan unduh berkas |
| `SUPABASE_PUBLIC_BUCKET` | Ya | `catalog` | Foto katalog |
| `SUPABASE_PRIVATE_BUCKET` | Ya | `private-documents` | KTP, berkas pendaftaran, CV |
| `JWT_SECRET` | Ya | String acak minimal 32 karakter | Token login |
| `REDIS_URL` | Untuk push | `redis://localhost:6379` atau `rediss://...` | Antrean dan worker |
| `VAPID_SUBJECT` | Untuk push | `mailto:admin@banksampah.id` | Web Push |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Untuk push | Kunci publik VAPID | Browser dan server |
| `VAPID_PRIVATE_KEY` | Untuk push | Kunci privat VAPID | Server dan worker |
| `LOG_LEVEL` | Tidak | `silent`, `error`, `warn`, `info`, atau `debug` | Log |
| `APP_URL` | Tidak | Alamat aplikasi untuk skrip verifikasi (bawaan `http://localhost:3000`) | `verifikasi:api` |

**Mengambil nilai dari Supabase**

- `DATABASE_URL` dan `DIRECT_URL`: Dashboard Supabase, tombol **Connect**, tab **ORMs**, pilih **Prisma**. Salin kedua string, lalu ganti `[YOUR-PASSWORD]`. Jika password berisi karakter khusus, ubah ke format URL (`@` menjadi `%40`, `#` menjadi `%23`, `/` menjadi `%2F`).
- Kunci API: **Project Settings**, lalu **API Keys**. Kunci `service_role` (atau *secret*) hanya untuk server.
- `JWT_SECRET`: buat dengan `node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"`. Wajib diisi di semua lingkungan, termasuk Vercel.

## 5. Database: migrasi dan seed

### 5.1 Migrasi

Skema didefinisikan di `prisma/schema.prisma` dan diterapkan lewat dua berkas migrasi di `prisma/migrations/`:

| Migrasi | Isi |
|---|---|
| `20261028000000_init` | Membuat 4 enum, 8 tabel, indeks, dan relasi (baseline) |
| `20261029000000_v4_upgrade_and_check_constraints` | Menambah kolom dan tabel versi 4, serta **7 CHECK constraint** (validasi Lapis 3) |

Pada **database kosong**:

```bash
npx prisma migrate deploy
```

Hasilnya 8 tabel, 7 CHECK constraint, dan 9 foreign key. Periksa dengan `npm run verifikasi:schema`.

> **Database yang sudah berisi tabel** (misalnya Supabase milik tim yang dibuat sebelum ada migrasi dasar): `migrate deploy` akan menolak dengan galat P3005 karena database tidak kosong. Tandai kedua migrasi sebagai sudah diterapkan, **sekali saja**, oleh pemilik database:
>
> ```bash
> npx prisma migrate resolve --applied 20261028000000_init
> npx prisma migrate resolve --applied 20261029000000_v4_upgrade_and_check_constraints
> ```

### 5.2 Seed

```bash
npx prisma db seed        # atau: npm run db:seed
```

Seeder (`prisma/seed.ts`) aman dijalankan berulang dan mengisi:

- 1 admin, 2 petugas, dan 5 nasabah ([akun demo](#akun-demo)).
- 5 jenis sampah: `SMP-01` Botol PET (Rp 4.500/kg), `SMP-02` Kardus (Rp 2.500), `SMP-03` Aluminium (Rp 12.000), `SMP-04` Kertas HVS (Rp 3.000), `SMP-05` Besi (Rp 5.000).
- 5 setoran (`SET-001` sampai `SET-005`) dengan rincian dan mutasi saldo.
- 3 penarikan: `WD-001` disetujui (Budi, Rp 20.000), `WD-002` ditolak (Siti, Rp 50.000), dan `WD-003` menunggu persetujuan (Andi, Rp 15.000).
- Dokumen contoh (KTP nasabah dan CV petugas) di bucket privat. Bucket harus sudah dibuat oleh `scripts/setup-storage.ts`.

Mengembalikan data demo ke kondisi awal. Skrip ini menghapus setoran, penarikan, dan mutasi milik 5 nasabah demo, mengembalikan saldo mereka dan harga `SMP-01` serta `SMP-02`, tetapi **tidak** menghapus langganan push browser. Tanpa `--yes` ia hanya menampilkan rencana (dry-run). Pakai hanya di database demo, dan beri tahu tim karena database dipakai bersama:

```bash
npm run demo:reset -- --yes
npx prisma db seed
```

## 6. ERD dan model data

Delapan tabel. Tabel `users` dipakai bersama oleh tiga peran lewat kolom `role`.

```mermaid
erDiagram
    users ||--o{ user_documents : "punya berkas"
    users ||--o{ deposits : "nasabah menyetor"
    users ||--o{ deposits : "petugas mencatat"
    users ||--o{ withdrawals : "mengajukan"
    users ||--o{ withdrawals : "admin memproses"
    users ||--o{ balance_mutations : "riwayat saldo"
    users ||--o{ push_subscriptions : "perangkat notifikasi"
    deposits ||--|{ deposit_items : "rincian"
    waste_categories ||--o{ deposit_items : "jenis sampah"

    users {
        text id PK
        text name
        text email UK
        text password_hash
        text phone
        text address
        Role role "nasabah, petugas, admin"
        decimal balance "CHECK balance >= 0"
        timestamp created_at
        timestamp updated_at
    }
    user_documents {
        text id PK
        text user_id FK
        DocumentType document_type "KTP, BERKAS_PENDAFTARAN, CV"
        text original_name
        text storage_bucket
        text storage_object_key
        text mime_type
        int size_bytes "CHECK 1 sampai 5 MB"
        timestamp created_at
        timestamp updated_at
    }
    waste_categories {
        text id PK
        text code UK
        text name
        text unit
        decimal current_price_per_kg "CHECK > 0"
        text public_image_url
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }
    deposits {
        text id PK
        text transaction_code UK
        text nasabah_id FK
        text petugas_id FK
        decimal total_weight_kg "CHECK > 0"
        decimal total_amount "CHECK > 0"
        text status
        timestamp deposit_date
        timestamp created_at
        timestamp updated_at
    }
    deposit_items {
        text id PK
        text deposit_id FK
        text waste_category_id FK
        decimal weight_kg "CHECK > 0"
        decimal price_per_kg_snapshot "harga dikunci saat setoran, CHECK > 0"
        decimal subtotal "CHECK > 0"
    }
    withdrawals {
        text id PK
        text withdrawal_code UK
        text nasabah_id FK
        decimal amount "CHECK > 0"
        WithdrawalStatus status "PENDING, APPROVED, REJECTED"
        text approved_by FK
        text rejection_reason
        timestamp requested_at
        timestamp processed_at
    }
    balance_mutations {
        text id PK
        text user_id FK
        text reference_type
        text reference_id
        MutationType mutation_type "CREDIT, DEBIT"
        decimal amount "CHECK > 0"
        decimal balance_before
        decimal balance_after "CHECK >= 0"
        timestamp created_at
    }
    push_subscriptions {
        text id PK
        text user_id FK
        text endpoint UK
        text p256dh_key
        text auth_key
        text user_agent
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }
```

### Mengapa ada `price_per_kg_snapshot`

Harga sampah berubah dari waktu ke waktu. Jika riwayat setoran menghitung ulang dari harga hari ini, nilai transaksi lama ikut berubah dan saldo nasabah menjadi tidak masuk akal. Karena itu setiap baris `deposit_items` menyimpan **harga saat transaksi** di `price_per_kg_snapshot`, lalu `subtotal = weight_kg x price_per_kg_snapshot`.

Contoh dari data seed: `SET-002` (Siti, Kardus) tercatat dengan harga **Rp 2.500/kg**. Jika admin mengubah harga Kardus menjadi Rp 3.500, kolom `waste_categories.current_price_per_kg` ikut berubah, tetapi `SET-002` **tetap** Rp 2.500. Hanya setoran baru yang memakai Rp 3.500. Ubah harga lewat menu **Jenis dan Harga Sampah** (admin), lalu buktikan dengan:

```sql
SELECT wc.code, di.price_per_kg_snapshot AS harga_saat_setoran, wc.current_price_per_kg AS harga_sekarang
FROM deposit_items di JOIN waste_categories wc ON wc.id = di.waste_category_id;
```

### CHECK constraint (validasi Lapis 3)

Database menolak data yang tidak masuk akal walaupun aplikasi dilewati. Tiga lapis validasi bekerja sendiri-sendiri: **Lapis 1** form di browser, **Lapis 2** API (Zod, peran, isi berkas), **Lapis 3** constraint database.

| Constraint | Tabel | Aturan |
|---|---|---|
| `check_users_balance_non_negative` | `users` | Saldo tidak boleh negatif |
| `check_waste_categories_price_positive` | `waste_categories` | Harga per kg harus lebih dari 0 |
| `check_deposits_weight_and_amount_positive` | `deposits` | Total berat dan total nilai harus lebih dari 0 |
| `check_deposit_items_values_positive` | `deposit_items` | Berat, harga saat setoran, dan subtotal harus lebih dari 0 |
| `check_withdrawals_amount_positive` | `withdrawals` | Nominal penarikan harus lebih dari 0 |
| `check_balance_mutations_positive_after` | `balance_mutations` | Nominal mutasi lebih dari 0 dan saldo sesudah mutasi tidak negatif |
| `check_user_documents_size_bytes` | `user_documents` | Ukuran dokumen 1 byte sampai 5 MB (5.242.880 byte) |

Ketujuhnya dapat diperiksa kapan saja dengan `npm run verifikasi:schema`, atau lewat SQL:

```sql
SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint
WHERE contype = 'c' AND connamespace = 'public'::regnamespace ORDER BY conname;
```

## 7. Arsitektur

```mermaid
flowchart LR
    subgraph Klien["Browser pengguna"]
        UI["Antarmuka Next.js (React)"]
        SW["Service Worker (sw.js)"]
    end
    subgraph Web["Server web (Next.js)"]
        MW["middleware: cek JWT dan peran"]
        RH["Route Handler dan Server Component"]
        SVC["Layanan: setoran, saldo, penarikan"]
    end
    subgraph Data["Penyimpanan"]
        PG[("PostgreSQL (Supabase)")]
        ST[("Supabase Storage: catalog publik, private-documents privat")]
        RD[("Redis")]
    end
    subgraph Latar["Proses latar belakang"]
        WK["Worker BullMQ (npm run worker)"]
    end
    PUSH["Layanan push browser (FCM, Mozilla, Apple)"]

    UI -->|"HTTP + cookie JWT"| MW
    MW --> RH
    RH --> SVC
    SVC -->|"Prisma: transaksi dan row lock"| PG
    RH -->|"unggah dan signed URL"| ST
    SVC -->|"antre job notifikasi"| RD
    RD -->|"ambil job"| WK
    WK -->|"baca langganan aktif"| PG
    WK -->|"Web Push (VAPID)"| PUSH
    PUSH --> SW
    SW --> UI
```

Alur **petugas mencatat setoran sampai nasabah menerima notifikasi**:

```mermaid
sequenceDiagram
    actor P as Petugas
    participant W as Next.js - POST /api/deposits
    participant DB as PostgreSQL
    participant Q as Redis (BullMQ)
    participant K as Worker
    participant S as Layanan push
    actor N as Nasabah (browser)

    P->>W: Kirim setoran (nasabah, jenis sampah, berat)
    W->>W: Validasi Zod dan cek peran petugas
    W->>DB: Transaksi: kunci baris saldo, simpan setoran dan item (harga dikunci), tambah saldo, catat mutasi
    DB-->>W: Berhasil
    W->>Q: Antre job notifikasi
    W-->>P: 201 Created (ringkasan setoran)
    Q->>K: Job diambil
    K->>DB: Ambil langganan push nasabah
    K->>S: Kirim Web Push (VAPID)
    S->>N: Notifikasi tampil lewat Service Worker
    N->>W: Klik notifikasi, buka dashboard
```

Poin penting arsitektur:

- **Antrean memisahkan pekerjaan lambat dari permintaan web.** Respons setoran tidak menunggu pengiriman notifikasi. Jika Redis atau worker mati, setoran tetap tersimpan; hanya notifikasinya yang tertunda atau tidak terkirim.
- **Konsistensi saldo.** Setiap perubahan saldo berjalan di dalam transaksi database dengan penguncian baris (`SELECT ... FOR UPDATE`), sehingga dua permintaan bersamaan tidak membuat saldo salah.
- **Hanya server yang menyentuh Storage dan database.** Browser tidak pernah memegang kunci rahasia; dokumen privat dibuka lewat `/documents/[id]/view` yang memeriksa pemilik atau admin.

## 8. Notifikasi push: VAPID dan worker

Push membutuhkan tiga hal berjalan bersama: **kunci VAPID**, **Redis**, dan **worker**.

### 8.1 Membuat kunci VAPID

Buat sepasang kunci **sekali**, lalu pakai pasangan yang **sama** di server web dan worker:

```bash
npx web-push generate-vapid-keys
```

Salin hasilnya ke `.env`:

```env
VAPID_SUBJECT="mailto:admin@banksampah.id"
NEXT_PUBLIC_VAPID_PUBLIC_KEY="<Public Key>"
VAPID_PRIVATE_KEY="<Private Key>"
```

Setelah mengubah `.env`, **restart** `npm run dev`. Variabel berawalan `NEXT_PUBLIC_` ditanam saat server dimulai. Mengganti kunci membuat langganan lama tidak valid, jadi nasabah perlu mematikan lalu mengaktifkan ulang notifikasinya.

### 8.2 Menyalakan Redis

```bash
docker run -d --name redis -p 6379:6379 redis:7
```

Atau pakai layanan terkelola (misalnya Upstash) dan isi `REDIS_URL` dengan alamat `rediss://...`. Periksa koneksi:

```bash
npx tsx --env-file=.env scripts/check-infra.ts
```

### 8.3 Menjalankan worker

Worker adalah proses terpisah dari server web. Jalankan di **terminal kedua**:

```bash
npm run worker
```

Tanda siap: log `Worker siap menerima job`. Antrean bernama `web-push-queue`; tiap job dicoba **maksimal 3 kali** dengan jeda eksponensial (2 detik, lalu 4 detik), dan worker memproses hingga 5 job bersamaan. Langganan yang sudah kedaluwarsa (HTTP 404 atau 410 dari layanan push) otomatis dinonaktifkan (`is_active = false`), bukan dianggap gagal.

### 8.4 Mencoba notifikasi

1. Buka **http://localhost:3000** (bukan alamat IP; push hanya berjalan di `localhost` atau HTTPS), masuk sebagai nasabah, lalu klik **Aktifkan Notifikasi** dan pilih **Izinkan**.
2. Catat setoran untuk nasabah itu sebagai petugas, atau kirim notifikasi uji langsung:

```bash
npx tsx --env-file=.env scripts/send-test-push.ts dewi@mail.com
```

3. Pantau antrean: `npx tsx --env-file=.env scripts/queue-status.ts`.

Jenis notifikasi: `DEPOSIT_VALIDATED` (setoran dicatat), `WITHDRAWAL_APPROVED`, dan `WITHDRAWAL_REJECTED`.

## 9. Keamanan

| Aspek | Penerapan |
|---|---|
| Kata sandi | Di-hash dengan bcrypt; tidak pernah disimpan atau dicatat polos |
| Sesi | JWT (HS256) berumur 7 hari di cookie `httpOnly`, `SameSite=Lax`, dan `Secure` di produksi |
| Hak akses (RBAC) | `middleware.ts` memeriksa peran per rute; setiap Route Handler dan halaman admin memeriksa ulang peran di server |
| Dokumen privat | Disimpan di bucket privat. Dibuka lewat `/documents/[id]/view`: pemilik atau admin mendapat tautan bertanda tangan berumur 60 detik, selain itu **403** |
| Unggah berkas | Maksimal 5 MB (KTP, berkas, CV) atau 2 MB (foto katalog); tipe diperiksa dari isi asli berkas (magic bytes), bukan hanya ekstensi |
| Validasi 3 lapis | Form di browser, Zod di API, dan CHECK constraint di database ([bagian 6](#6-erd-dan-model-data)) |
| Pembatasan laju | Login, registrasi, setoran, penarikan, unggah CV, akses dokumen, langganan push, dan operasi admin dibatasi per pengguna atau alamat |
| Konkurensi | Saldo dan persetujuan penarikan memakai `SELECT ... FOR UPDATE` di dalam transaksi |
| Log | `pino` dengan redaksi otomatis untuk kata sandi, token, cookie, header otorisasi, dan kunci privat VAPID |

Bucket privat tidak boleh bisa dibaca dengan kunci anon (yang boleh diketahui publik). Verifikasi kapan saja:

```bash
npx tsx --env-file=.env scripts/setup-storage.ts
```

Skrip ini mengunggah berkas uji ke bucket privat lalu mencoba mengunduhnya dengan kunci anon. Baris `✔ ... tidak bisa dibaca dengan kunci anon` berarti aman. Jika muncul `✘ BAHAYA`, ada kebijakan RLS pada `storage.objects` yang terlalu longgar; hapus kebijakan itu di Supabase SQL Editor (`DROP POLICY "nama kebijakan" ON storage.objects;`). Kunci `service_role` melewati RLS, jadi aplikasi tetap berfungsi tanpa kebijakan tersebut.

## 10. Pengujian 12 skenario

Setiap skenario dapat dibuktikan dengan skrip di `scripts/verifikasi/` atau secara manual. Urutan peragaan lengkap ada di [`docs/ALUR-DEMO.md`](docs/ALUR-DEMO.md).

| # | Skenario | Bukti |
|---|---|---|
| 1 | Validasi Lapis 1: form setoran menolak berat -2 kg, dan berkas 10 MB ditolak di browser tanpa request | Manual: petugas, Catat Setoran dan Profil CV |
| 2 | Validasi Lapis 2: API menolak data buruk lewat cURL (HTTP 400 dengan nama field) | `npm run verifikasi:api` |
| 3 | Validasi Lapis 3: database menolak saldo negatif lewat SQL langsung | `npm run verifikasi:constraint` / `npx tsx scripts/verify-constraints.ts` |
| 4 | Setoran Kardus 4 kg: saldo Dewi Rp 30.000 menjadi Rp 40.000 | `npm run verifikasi:api -- --with-deposit` |
| 5 | Notifikasi push masuk setelah setoran | Manual: worker dan browser nasabah |
| 6 | Admin menyetujui `WD-003` Andi: saldo Rp 36.000 menjadi Rp 21.000, notifikasi terkirim | Manual: admin, Penarikan Saldo |
| 7 | Penarikan melebihi saldo ditolak | `npm run verifikasi:api` |
| 8 | Harga berubah, riwayat setoran lama tidak berubah | Ubah harga manual, lalu `npm run verifikasi:api` dan SQL ([bagian 6](#mengapa-ada-price_per_kg_snapshot)) |
| 9 | Dokumen privat: akses bukan pemilik mendapat 403 | `npm run verifikasi:api` |
| 10 | Langganan push kedaluwarsa dinonaktifkan, job gagal dicoba ulang | `npm run verifikasi:push` (pasti, tanpa internet) dan `npm run verifikasi:subscription` (nyata, butuh worker) |
| 11 | Log tidak membocorkan data sensitif | `npm run verifikasi:log` |
| 12 | `prisma migrate deploy` di database kosong menghasilkan 8 tabel | `npm run verifikasi:schema` |

## 11. Kualitas kode

```bash
npx tsc --noEmit                                         # tipe
npm run lint                                             # ESLint
npx eslint -c eslint.a11y.config.mjs app components      # audit aksesibilitas ketat (jsx-a11y)
npx tsx --env-file=.env scripts/check-report-queries.ts  # bukti laporan bebas N+1
```

GitHub Actions (`.github/workflows/ci.yml`) menjalankan instalasi, pengecekan tipe, lint, dan build pada setiap push dan pull request. Aksesibilitas: semua dialog modal memakai komponen `Modal` berbasis `<dialog>` (fokus terkunci, tombol Esc, fokus kembali ke pemicu), label form terhubung ke input, dan tabel memiliki `<caption>`.

## 12. Struktur proyek

```text
app/                    Halaman dan Route Handler (App Router)
  (auth)/               login dan register
  admin/                users, waste-categories, withdrawals, reports
  nasabah/              dashboard, withdrawals
  petugas/              deposits, profile
  api/                  auth, deposits, withdrawals, admin/*, petugas/cv, push/subscribe
  documents/[id]/view/  akses dokumen privat (403 atau signed URL)
components/             Komponen UI (layout, ui, admin) dan PushToggle
lib/                    auth, prisma, supabase, queue, redis, ratelimit, logger, services/*, validation/*
worker/                 Worker BullMQ dan pemroses push
prisma/                 schema.prisma, migrations/, seed.ts
public/                 sw.js (Service Worker) dan ikon
scripts/                setup-storage, seed-catalog, check-infra, send-test-push, verifikasi/*, dan lainnya
docs/                   Alur demo
```

## 13. Deployment

- **Aplikasi web (Next.js)**: Vercel. Isi semua variabel di [bagian 4](#4-konfigurasi-lingkungan-env) pada **Settings, Environment Variables**, termasuk `JWT_SECRET`. Perintah `build` sudah menjalankan `prisma generate`. Setelah mengubah variabel, lakukan **Redeploy**.
- **Worker**: butuh proses yang berjalan terus (`npm run worker`), jadi **tidak bisa** di fungsi serverless Vercel. Jalankan di layanan yang mendukung proses panjang (VPS, Railway, Render, atau sejenisnya) dengan `.env` yang sama, terutama `DATABASE_URL`, `REDIS_URL`, dan kunci VAPID.
- **Redis**: layanan terkelola (misalnya Upstash), dibagi oleh server web dan worker.
- **Database dan Storage**: Supabase. Jalankan `npx prisma migrate deploy` sebelum rilis pertama ([bagian 5](#5-database-migrasi-dan-seed)).
- Jangan mengisi `ALLOW_INSECURE_TLS` di produksi.

## 14. Fitur dan keterbatasan

### Fitur yang selesai

| Area | Fitur | Status |
|---|---|---|
| Publik | Halaman utama 7 elemen (profil, jenis dan harga dengan foto, prosedur, jadwal, lokasi, daftar) | Selesai |
| Akun | Registrasi dengan unggah KTP, login, logout, kontrol akses per peran | Selesai |
| Nasabah | Dashboard saldo, riwayat setoran dan mutasi (filter tanggal, paginasi), pengajuan penarikan | Selesai |
| Petugas | Catat setoran multi-jenis dengan harga dikunci, unggah dan ganti CV | Selesai |
| Admin | Kelola pengguna dan petugas, CRUD jenis dan harga sampah dengan foto, persetujuan atau penolakan penarikan | Selesai |
| Laporan | Rekap per jenis sampah, total setoran, penarikan per status, sisa saldo, dengan filter periode, tanpa N+1 | Selesai |
| Notifikasi | Service Worker, langganan push, antrean BullMQ, worker dengan retry dan penonaktifan langganan kedaluwarsa | Selesai |
| Keamanan | Dokumen privat, validasi 3 lapis, row locking, pembatasan laju, log dengan redaksi | Selesai |
| Kualitas | CI, audit aksesibilitas, skrip verifikasi 12 skenario | Selesai |

### Keterbatasan

- **Pembatasan laju disimpan di memori proses.** Hitungan hilang saat server restart dan tidak dibagi antarinstans. Untuk produksi berinstans banyak, pindahkan ke Redis.
- **Worker harus berjalan terpisah.** Tanpa worker, atau tanpa Redis, notifikasi tidak terkirim. Setoran dan penarikan tetap diproses normal.
- **Web Push** membutuhkan HTTPS atau `localhost`. Perilaku di Safari dan iOS punya syarat tambahan dan belum diuji.
- **Belum ada** verifikasi email, pengaturan ulang kata sandi, ekspor laporan (CSV atau PDF), dan pengujian otomatis unit atau end-to-end. Pengujian dilakukan lewat skrip verifikasi 12 skenario, uji manual, dan audit statis.
- **Laporan**: sisa saldo selalu kondisi saat laporan dibuat dan tidak mengikuti rentang tanggal.
- **Foto katalog** ditampilkan dengan tag `<img>` biasa, belum memakai optimasi `next/image`.
- **Satu peran per akun.** Satu orang yang berperan ganda butuh dua akun.

## 15. Tim

| Peran dalam proyek | Nama | Tanggung jawab utama |
|---|---|---|
| Orang 1 | [Muhammad Ikhsanul FIkri Ramadhan] | Fondasi: skema dan migrasi, autentikasi, RBAC, dokumen privat, persetujuan penarikan, CI, deployment |
| Orang 2 | [Yessy Shafitri ] | Antarmuka: layout 3 peran, halaman utama, CRUD jenis dan harga, Service Worker dan langganan push, laporan, audit aksesibilitas, dokumentasi |
| Orang 3 | [Nazzwa Vientika Triana] | Transaksi: setoran, riwayat, penarikan nasabah, antrean dan worker, logger, seeder, skrip verifikasi |
