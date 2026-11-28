/**
 * Skenario 11: bukti Pino menyamarkan data rahasia.
 * Jalankan: npm run verifikasi:log
 */
import { createContextLogger, startTimer } from "../../lib/logger";

const log = createContextLogger("SCRIPT");
const stop = startTimer();

log.info(
  {
    operation: "demo_redaction",
    jobId: "deposit-notif-contoh",
    password: "rahasia123",
    token: "eyJhbGciOi...",
    VAPID_PRIVATE_KEY: "kunci-privat-contoh",
    user: { email: "budi@mail.com", password_hash: "$2a$10$contoh" },
    duration_ms: stop(),
  },
  "Contoh log: lihat password, token, dan VAPID_PRIVATE_KEY tersamarkan"
);
