// scripts/check-encoding.mjs - guard against the #1 Windows script killer
//
// WHY: Windows PowerShell 5.1 reads .ps1 files as ANSI unless they start with
// a UTF-8 BOM. A Persian string in a BOM-less .ps1 is destroyed at parse time:
//     "The string is missing the terminator: '."
// and the whole script refuses to run. This happened for real in step 1.10.
//
// RULE this script enforces:
//   - .ps1  -> must be pure ASCII (safest), OR start with a UTF-8 BOM
//   - .mjs  -> must be valid UTF-8 (Node always reads UTF-8)
//
// Run from the project root:
//     node scripts/check-encoding.mjs
// Exit code 1 if any file would break on Windows.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, extname } from "node:path";

const ROOT = process.cwd();
const SKIP = new Set(["node_modules", ".next", ".git", "backups", "db", ".arena"]);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const files = walk(ROOT).filter((f) => [".ps1", ".mjs"].includes(extname(f).toLowerCase()));
let bad = 0;

for (const f of files) {
  const rel = relative(ROOT, f);
  const buf = readFileSync(f);
  const hasBom = buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;
  let text;
  try {
    text = buf.toString("utf8");
    if (text.includes("\uFFFD")) throw new Error("invalid UTF-8");
  } catch {
    console.log(`FAIL  ${rel}  -> not valid UTF-8`);
    bad++;
    continue;
  }
  const ext = extname(f).toLowerCase();
  if (ext === ".ps1") {
    const nonAscii = /[^\x00-\x7F]/.test(text);
    if (nonAscii && !hasBom) {
      console.log(`FAIL  ${rel}  -> has non-ASCII text but NO BOM.`);
      console.log(`        Windows PowerShell 5.1 will destroy the Persian text and refuse to run.`);
      console.log(`        Fix: make the file pure ASCII, or save it as "UTF-8 with BOM".`);
      bad++;
    }
  }
}

console.log("");
if (bad === 0) {
  console.log(`OK - ${files.length} files checked, all safe for Windows PowerShell.`);
  process.exit(0);
}
console.log(`${bad} file(s) would break on Windows. Fix them before committing.`);
process.exit(1);
