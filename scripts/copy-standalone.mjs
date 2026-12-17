/**
 * copy-standalone.mjs — کپی فایل‌های لازم به پوشهٔ standalone
 *
 * چرا این فایل هست:
 *   اسکریپت build قبلاً دو دستور `cp -r` داشت. `cp` یک دستور یونیکسی
 *   است و روی ویندوز وجود ندارد، پس `npm run build` با
 *     'cp' is not recognized as an internal or external command
 *   شکست می‌خورد — حتی وقتی خودِ `next build` کامل و موفق تمام شده بود.
 *
 *   این فایل همان کار را با node:fs انجام می‌دهد، روی هر سیستمی کار می‌کند،
 *   و اگر پوشهٔ standalone ساخته نشده باشد (مثلاً output تنظیم نشده)
 *   با آرامش رد می‌شود و بیلد را نمی‌شکند.
 */
import { cpSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const standalone = join(root, '.next', 'standalone');

if (!existsSync(standalone)) {
  console.log('standalone output not found - skipping the copy.');
  console.log('(next.config.ts must have output: "standalone" for this step.)');
  process.exit(0);
}

const jobs = [
  { from: join(root, '.next', 'static'), to: join(standalone, '.next', 'static'), label: '.next/static' },
  { from: join(root, 'public'),        to: join(standalone, 'public'),        label: 'public' },
];

for (const job of jobs) {
  if (!existsSync(job.from)) {
    console.log(`skipped ${job.label} - source not found`);
    continue;
  }
  cpSync(job.from, job.to, { recursive: true });
  console.log(`copied ${job.label}`);
}

console.log('standalone ready.');
