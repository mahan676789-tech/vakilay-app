// scripts/snapshot-db.mjs — safe, consistent snapshot of the SQLite DB
// نسخهٔ ۳ — بعد از دور دوم ریویو cubic
//
// WHY: `Copy-Item db\vakilay.db backups\...` while the app is writing can
// capture a HALF-WRITTEN database. `VACUUM INTO` makes a byte-consistent
// snapshot even while other connections are writing.
//
// 🛠️ اصلاح‌های دور دوم ریویو:
//   P0  اگر مسیر خروجی همان دیتابیس اصلی بود، قبلاً اول حذف می‌شد → نابودی DB.
//       حالا قبل از هر نوشتنی رد می‌شود (مسیر، هویت فایل، و هدر SQLite).
//   P2  قبلاً DB_PATH وجود یک فایل را چک می‌کرد ولی Prisma از DATABASE_URL
//       فایل دیگری می‌خواند → ممکن بود یک فایل «چک» و فایل دیگری «بکاپ» شود.
//       حالا مسیر واقعی را از خود Prisma می‌پرسیم (`PRAGMA database_list`)
//       → یک منبع حقیقت، نه دو تا.
//   P2  integrity_check روی دیتابیس اصلی اجرا می‌شد. حالا روی خود فایل
//       snapshot، با یک اتصال جدا (read-only) بررسی می‌شود.
//   P2  تست `includes("ok")` بود و پیام `CHECK constraint failed in Bookmark`
//       هم رد می‌شد. حالا مقایسهٔ دقیق با `ok`.
//
// HOW TO RUN (inside the running container):
//     docker exec vakilay-dev node scripts/snapshot-db.mjs /app/backups/NAME.db
//
// EXIT CODES:
//   0 = snapshot written + integrity_check of the SNAPSHOT is exactly "ok"
//   1 = snapshot/verification failed
//   2 = wrong usage / refusing (would delete the live database)

import { PrismaClient } from "@prisma/client";
import { openSync, readSync, closeSync, existsSync, rmSync, statSync } from "node:fs";
import { resolve } from "node:path";

const target = process.argv[2];
if (!target) {
  console.error("usage: node scripts/snapshot-db.mjs <absolute-output-path.db>");
  process.exit(2);
}

const out = resolve(target);
const prisma = new PrismaClient();

// ---- ONE source of truth: ask Prisma which file it actually opened --------
let src;
try {
  const dbs = await prisma.$queryRawUnsafe("PRAGMA database_list");
  const main = dbs.find((d) => d.name === "main");
  if (!main?.file) throw new Error("Prisma did not report a database file (in-memory?)");
  src = resolve(main.file);
} catch (err) {
  console.error(`[ERR] cannot determine the live database file: ${String(err?.message ?? err).split("\n")[0]}`);
  await prisma.$disconnect();
  process.exit(1);
}

if (!existsSync(src)) {
  console.error(`[ERR] live database not found: ${src}`);
  await prisma.$disconnect();
  process.exit(1);
}

function fileIdentity(path) {
  try { const s = statSync(path); return `${s.dev}:${s.ino}`; } catch { return null; }
}
function looksLikeSqlite(path) {
  try {
    const fd = openSync(path, "r");
    const buf = Buffer.alloc(16);
    readSync(fd, buf, 0, 16, 0);
    closeSync(fd);
    return buf.toString("latin1").startsWith("SQLite format 3");
  } catch { return false; }
}

// ---- P0 guards: never write over the live database ------------------------
if (out === src) {
  console.error(`[ERR] refusing: the output path IS the live database (${src}).`);
  await prisma.$disconnect();
  process.exit(2);
}
if (existsSync(out) && fileIdentity(out) === fileIdentity(src)) {
  console.error("[ERR] refusing: the output file is the SAME file as the live database.");
  await prisma.$disconnect();
  process.exit(2);
}
if (existsSync(out) && looksLikeSqlite(out)) {
  console.error(`[ERR] refusing: ${out} already exists and is a SQLite file — pick a new name.`);
  await prisma.$disconnect();
  process.exit(2);
}

rmSync(out, { force: true }); // VACUUM INTO refuses to overwrite

try {
  await prisma.$executeRawUnsafe(`VACUUM INTO '${out.replaceAll("'", "''")}'`);
  if (!existsSync(out) || statSync(out).size === 0) {
    console.error("[ERR] VACUUM INTO reported success but the output file is missing/empty.");
    process.exit(1);
  }
  console.log(`[OK] snapshot written: ${out} (${(statSync(out).size / 1024 / 1024).toFixed(1)} MB)`);
} catch (err) {
  console.error(`[ERR] snapshot failed: ${String(err?.message ?? err).split("\n")[0]}`);
  process.exit(1);
} finally {
  await prisma.$disconnect();
}

// ---- verify the SNAPSHOT itself, through a second connection --------------
const check = new PrismaClient({ datasources: { db: { url: `file:${out}` } } });
try {
  const rows = await check.$queryRawUnsafe("PRAGMA integrity_check");
  const first = rows?.[0]?.integrity_check;
  if (first === "ok") {           // exact — never a substring
    console.log(`[OK] integrity_check on the snapshot: ${first}`);
    process.exit(0);
  }
  console.error(`[ERR] integrity_check on the snapshot returned: ${JSON.stringify(rows)}`);
  process.exit(1);
} catch (err) {
  console.error(`[ERR] could not verify the snapshot: ${String(err?.message ?? err).split("\n")[0]}`);
  process.exit(1);
} finally {
  await check.$disconnect();
}
