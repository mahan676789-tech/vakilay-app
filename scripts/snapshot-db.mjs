// scripts/snapshot-db.mjs — safe, consistent snapshot of the SQLite DB
//
// WHY THIS FILE EXISTS (cubic review of PR #2, P1):
//   `Copy-Item db\vakilay.db backups\...` while the app is still running can
//   capture a HALF-WRITTEN database. This script uses SQLite's own
//   `VACUUM INTO`, which produces a byte-consistent snapshot even if other
//   connections are writing at that moment.
//
// HOW TO RUN (from inside the running container, Prisma is already there):
//     docker exec vakilay-dev node scripts/snapshot-db.mjs /app/backups/NAME.db
//
// EXIT CODES:
//   0 = snapshot written and integrity_check = ok
//   1 = database missing / snapshot failed
//   2 = wrong usage
//
// READ-ONLY GUARANTEE: VACUUM INTO never modifies the source database.

import { PrismaClient } from "@prisma/client";
import { existsSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const target = process.argv[2];
if (!target) {
  console.error("usage: node scripts/snapshot-db.mjs <absolute-output-path.db>");
  process.exit(2);
}

const src = resolve(process.env.DB_PATH ?? "/app/db/vakilay.db");
if (!existsSync(src)) {
  console.error(`[ERR] source database not found: ${src}`);
  process.exit(1);
}

const out = resolve(target);
rmSync(out, { force: true }); // VACUUM INTO refuses to overwrite

const prisma = new PrismaClient();
try {
  await prisma.$executeRawUnsafe(`VACUUM INTO '${out.replaceAll("'", "''")}'`);
  const ok = await prisma.$queryRawUnsafe("PRAGMA integrity_check");
  const verdict = JSON.stringify(ok);
  if (!verdict.includes("ok")) {
    console.error(`[ERR] integrity_check returned: ${verdict}`);
    process.exit(1);
  }
  console.log(`[OK] snapshot written: ${out}`);
  console.log(`[OK] integrity_check: ${verdict}`);
} catch (err) {
  console.error(`[ERR] snapshot failed: ${String(err?.message ?? err).split("\n")[0]}`);
  process.exit(1);
} finally {
  await prisma.$disconnect();
}
