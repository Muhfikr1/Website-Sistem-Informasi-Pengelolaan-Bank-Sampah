-- Skenario 3: Validasi Lapis 3 (CHECK constraint).
-- Jalankan di Supabase > SQL Editor. Jalankan SATU PERNYATAAN PER KLIK "Run",
-- karena pernyataan pertama yang error menghentikan pernyataan berikutnya.
-- Setiap pernyataan HARUS gagal dengan pesan: violates check constraint "..."
-- Pernyataan dibungkus BEGIN ... ROLLBACK, jadi jika constraint ternyata tidak ada,
-- perubahannya tetap dibatalkan dan data demo aman.

-- 1. Saldo negatif (skenario utama di Bab 9)
BEGIN;
UPDATE users SET balance = -5000 WHERE email = 'budi@mail.com';
ROLLBACK;

-- 2. Harga sampah 0
BEGIN;
UPDATE waste_categories SET current_price_per_kg = 0 WHERE code = 'SMP-01';
ROLLBACK;

-- 3. Berat setoran 0
BEGIN;
UPDATE deposits SET total_weight_kg = 0 WHERE transaction_code = 'SET-001';
ROLLBACK;

-- 4. Berat rincian setoran negatif
BEGIN;
UPDATE deposit_items SET weight_kg = -1 WHERE id = (SELECT id FROM deposit_items LIMIT 1);
ROLLBACK;

-- 5. Nominal penarikan 0
BEGIN;
UPDATE withdrawals SET amount = 0 WHERE withdrawal_code = 'WD-003';
ROLLBACK;

-- 6. Ukuran dokumen 6 MB (batas 5 MB)
BEGIN;
UPDATE user_documents SET size_bytes = 6000000 WHERE id = (SELECT id FROM user_documents LIMIT 1);
ROLLBACK;

-- 7. Saldo setelah mutasi negatif
BEGIN;
UPDATE balance_mutations SET balance_after = -1 WHERE id = (SELECT id FROM balance_mutations LIMIT 1);
ROLLBACK;

-- Bukti data tidak berubah (jalankan setelah semuanya):
SELECT email, balance FROM users WHERE email = 'budi@mail.com';
