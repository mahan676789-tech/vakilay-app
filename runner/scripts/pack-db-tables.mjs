// scripts/pack-db-tables.mjs — portable copy of the SQLite database
// Works on Node 20 (your PC) AND Node 22 (the container). No npm install.
//
// TWO MODES, automatically chosen:
//   1) node:sqlite is available (container / Node >= 22.5)
//        -> VACUUM INTO: a consistent snapshot even while the app writes.
//   2) node:sqlite is NOT available (your PC, Node 20)
//        -> byte-exact copy of the main file, ALLOWED ONLY when there is no
//           pending write-ahead log (-wal). If a non-empty -wal exists, the
//           newest transactions live in that file and a raw copy could miss
//           them, so the script REFUSES and tells you to use the container.
//
// SAFETY (from two review rounds):
//   - never writes to the live database
//   - refuses if the output is the live file (path + file identity + header)
//   - refuses to overwrite an existing SQLite file (would destroy a backup)
//   - verifies integrity AND row counts of the OUTPUT when an engine exists
//   - on Node 20 it proves the copy with SHA256 equality instead
//
// USAGE:
//     node scripts/pack-db-tables.mjs <live-db> <output.db>
//     node scripts/pack-db-tables.mjs -verify <source.db> <copy.db>
// EXIT: 0 ok | 1 failure | 2 refused / bad usage | 3 needs container

import { readFileSync, writeFileSync, existsSync, statSync, openSync, readSync, closeSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { createHash } from "node:crypto";

const args = process.argv.slice(2);
const verifyOnly = args[0] === "-verify";
const files = verifyOnly ? args.slice(1) : args;

if (files.length < 2) {
  console.error("usage: node scripts/pack-db-tables.mjs [-verify] <source.db> <output.db>");
  process.exit(2);
}

const src = resolve(files[0]);
const out = resolve(files[1]);

function fail(msg, code = 1) { console.error(`[ERR] ${msg}`); process.exit(code); }
function identity(p) { try { const s = statSync(p); return `${s.dev}:${s.ino}`; } catch { return null; } }
function headBytes(p, n = 100) {
  const fd = openSync(p, "r");
  const buf = Buffer.alloc(n);
  readSync(fd, buf, 0, n, 0);
  closeSync(fd);
  return buf;
}
function isSqlite(p) {
  try { return headBytes(p, 16).toString("latin1").startsWith("SQLite format 3"); } catch { return false; }
}
function sha256(p) { return createHash("sha256").update(readFileSync(p)).digest("hex"); }
function mb(p) { return (statSync(p).size / 1024 / 1024).toFixed(1); }

async function loadSqlite() {
  try {
    const mod = await import("node:sqlite");
    if (typeof mod.DatabaseSync !== "function") return null;
    return mod.DatabaseSync;
  } catch {
    return null;
  }
}

async function inspect(dbPath, DatabaseSync) {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const integrity = db.prepare("PRAGMA integrity_check").get()?.integrity_check;
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all()
      .map((r) => r.name);
    const counts = {};
    for (const t of tables) counts[t] = Number(db.prepare(`SELECT COUNT(*) AS c FROM "${t}"`).get().c);
    return { integrity, tables, counts };
  } finally {
    db.close();
  }
}

// ---------------------------------------------------------------------------
// MAIN
// ---------------------------------------------------------------------------
if (!existsSync(src)) fail(`source not found: ${src}`, 2);
if (!isSqlite(src)) fail(`source is not an SQLite database: ${src}`, 2);

if (!verifyOnly) {
  if (out === src) fail("refusing: output path IS the source database", 2);
  if (existsSync(out)) {
    if (identity(out) === identity(src)) fail("refusing: output is the SAME file as the source", 2);
    if (isSqlite(out)) fail(`refusing: ${out} already exists and is a SQLite file - pick a new name`, 2);
  }
}

const head = headBytes(src, 100);
const pageSizeRaw = head.readUInt16BE(16);
const pageSize = pageSizeRaw === 1 ? 65536 : pageSizeRaw;
const pageCount = head.readUInt32BE(28);
console.log(`[i] source: ${src}`);
console.log(`[i]         ${mb(src)} MB, page size ${pageSize}, ${pageCount} pages`);

const DatabaseSync = await loadSqlite();
let method;

if (verifyOnly) {
  method = "verify only";
} else if (DatabaseSync) {
  const db = new DatabaseSync(src, { readOnly: true });
  try {
    db.exec("PRAGMA busy_timeout = 15000;");
    db.exec(`VACUUM INTO '${out.replaceAll("'", "''")}'`);
    method = "VACUUM INTO (node:sqlite) - consistent even while the app writes";
  } finally {
    db.close();
  }
} else {
  // ---- Node 20 fallback: byte copy, only when no pending WAL ----
  const wal = `${src}-wal`;
  const walBytes = existsSync(wal) ? statSync(wal).size : 0;
  if (walBytes > 0) {
    console.error("");
    console.error(`[!] This database has a pending write-ahead log (${walBytes} bytes).`);
    console.error("    Newest transactions are still in that file, so a plain copy");
    console.error("    could miss data. Refusing to produce a backup that looks fine");
    console.error("    but is incomplete.");
    console.error("");
    console.error("    Use the container instead (it has Node 22 and can snapshot safely):");
    console.error("        docker exec vakilay-dev node scripts/pack-db-tables.mjs /app/db/vakilay.db /app/backups/NAME.db");
    console.error("");
    process.exit(3);
  }
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, readFileSync(src));
  method = "byte-exact copy (no pending WAL, so this is as valid as the source)";
}

if (!existsSync(out) || statSync(out).size === 0) fail("output file is missing or empty");
console.log(`[OK] wrote: ${out} (${mb(out)} MB)`);
console.log(`[i] method: ${method}`);

// ---------------- verify ----------------
if (DatabaseSync) {
  const a = await inspect(src, DatabaseSync);
  const b = await inspect(out, DatabaseSync);
  if (b.integrity !== "ok") fail(`integrity_check of the copy is not ok: ${JSON.stringify(b.integrity)}`);
  const bad = [];
  for (const t of a.tables) {
    if (!(t in b.counts)) bad.push(`${t}: missing in the copy`);
    else if (a.counts[t] !== b.counts[t]) bad.push(`${t}: source ${a.counts[t]} vs copy ${b.counts[t]}`);
  }
  if (bad.length) {
    console.error(`[ERR] ${bad.length} table(s) differ:`);
    for (const l of bad.slice(0, 15)) console.error(`        ${l}`);
    process.exit(1);
  }
  console.log(`[OK] verify: integrity=ok, ${a.tables.length}/${a.tables.length} tables have identical row counts`);
} else {
  // no engine: prove with SHA256 equality (only meaningful for the byte copy)
  const s1 = sha256(src), s2 = sha256(out);
  if (s1 === s2) {
    console.log(`[OK] verify: SHA256 of the copy equals the source`);
    console.log(`           ${s2}`);
    console.log("[i] Row-level proof will also run in the container during step 1.11.");
  } else {
    fail("copy is not byte-identical to the source - do not use it");
  }
}

// sidecar manifest for the record
if (!verifyOnly) {
  writeFileSync(
    `${out}.json`,
    JSON.stringify(
      {
        at: new Date().toISOString(),
        node: process.version,
        method,
        source: src,
        copy: out,
        sourceSha256: sha256(src),
        copySha256: sha256(out),
        pageSize,
        pageCount,
      },
      null,
      2
    )
  );
  console.log(`[i] manifest: ${out}.json`);
}

process.exit(0);
