import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

function loadEnvIfMissing() {
  if (process.env.DIRECT_URL) return;
  for (const file of [".env.local", ".env"]) {
    const filePath = path.join(process.cwd(), file);
    if (!fs.existsSync(filePath)) continue;
    const content = fs.readFileSync(filePath, "utf8");
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eqIdx = line.indexOf("=");
      if (eqIdx === -1) continue;
      const key = line.slice(0, eqIdx).trim();
      let val = line.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

loadEnvIfMissing();

const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DIRECT_URL || process.env.DATABASE_URL } },
});

async function main() {
  await prisma.$executeRawUnsafe(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Allow insert private documents'
      ) THEN
        CREATE POLICY "Allow insert private documents"
        ON storage.objects FOR INSERT
        TO anon, authenticated, service_role
        WITH CHECK (bucket_id = 'private-documents');
      END IF;

      IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Allow public catalog access'
      ) THEN
        CREATE POLICY "Allow public catalog access"
        ON storage.objects FOR ALL
        TO anon, authenticated, service_role
        USING (bucket_id = 'catalog')
        WITH CHECK (bucket_id = 'catalog');
      END IF;
    END $$;
  `);
  console.log("Safe Storage RLS policies applied.");
}

main()
  .catch((err) => {
    console.error("Failed to apply policies:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
