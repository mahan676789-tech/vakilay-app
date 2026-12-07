# اصلاح خودکار همهٔ خطاهای TypeScript — گام ۱.۹
# نسخهٔ ۲ — بعد از ریویو cubic روی PR #2
# این فایل را در ریشهٔ پروژه (D:\Vakilay\project) بگذار و اجرا کن:
#     powershell -ExecutionPolicy Bypass -File .\APPLY-FIXES-1.9.ps1
# هر ۸ فایل قبل از تغییر، با پسوند ".bak-1.9" پشتیبان می‌شوند.
#
# 🛠️ اصلاح‌های نسخهٔ ۲ (ریویو cubic):
#   P2-۱  راهنمای «برگشت» فقط فایل‌های همین اسکریپت را برمی‌گرداند
#          (نه  git restore .  که همهٔ کارهای دیگرت را هم پاک می‌کرد)
#   P2-۲  اسکریپت دو مرحله‌ای شد:
#            مرحلهٔ ۱ (خشک): بررسی می‌کند هر ۸ الگو دقیقاً یک جا پیدا می‌شود
#            مرحلهٔ ۲ (نوشتن): فقط اگر «همهٔ ۸» سالم بودند، شروع به نوشتن می‌کند
#          قبلاً اگر ۳ فایل NO-MATCH می‌داد، ۵ فایل دیگر «نیمه‌کاره» تغییر
#          می‌کردند و اسکریپت هم موفق گزارش می‌داد. حالا یا همه یا هیچ‌کدام.

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

# ─────────────────────────────────────────────────────────────
#  فهرست کامل اصلاح‌ها (فقط تعریف — هنوز هیچ فایلی تغییر نکرده)
# ─────────────────────────────────────────────────────────────
$patches = @()

$patches += @{
    RelPath  = 'next.config.ts'
    Note     = 'حذف گزینهٔ پشتیبانی‌نشده'
    OldLines = @('  analyzerMode: "static",', '  reportFilename: "../analyze/<name>.html",', '});')
    NewLines = @('  analyzerMode: "static",', '});')
}
$patches += @{
    RelPath  = 'src/app/api/exam/submit/route.ts'
    Note     = 'حذف spread بی‌اثر'
    OldLines = @('      bySubject[subjectTitle] = { correct: 0, wrong: 0, unanswered: 0, total: 0, ...bySubject[subjectTitle] };')
    NewLines = @('      bySubject[subjectTitle] = { correct: 0, wrong: 0, unanswered: 0, total: 0 };')
}
$patches += @{
    RelPath  = 'src/components/app/builder-view.tsx'
    Note     = 'تایپ Record<string,string>'
    OldLines = @(
        "              const labels = { easy: 'آسان', medium: 'متوسط', hard: 'دشوار' };",
        "              const colors = { easy: 'bg-[var(--gold)]', medium: 'bg-[var(--gold-dark)]', hard: 'bg-[var(--gold)]' };"
    )
    NewLines = @(
        "              const labels: Record<string, string> = { easy: 'آسان', medium: 'متوسط', hard: 'دشوار' };",
        "              const colors: Record<string, string> = { easy: 'bg-[var(--gold)]', medium: 'bg-[var(--gold-dark)]', hard: 'bg-[var(--gold)]' };"
    )
}
$patches += @{
    RelPath  = 'src/components/app/exam-player.tsx'
    Note     = 'تایپ صریح idx'
    OldLines = @('      onNavigate={(idx) => setReviewIndex(idx)}')
    NewLines = @('      onNavigate={(idx: number) => setReviewIndex(idx)}')
}
$patches += @{
    RelPath  = 'src/components/app/leaderboard-view.tsx'
    Note     = 'افزودن فیلد id'
    OldLines = @('interface LeaderboardEntry {')
    NewLines = @('interface LeaderboardEntry {', '  id: string;')
}
$patches += @{
    RelPath  = 'src/app/api/leaderboard/route.ts'
    Note     = 'ارسال id به کلاینت'
    OldLines = @('  const list = entries.map((e, idx) => ({')
    NewLines = @('  const list = entries.map((e, idx) => ({', '    id: e.id,')
}
$patches += @{
    RelPath  = 'src/components/app/lesson-view.tsx'
    Note     = 'چک وجود شناسه'
    OldLines = @('      setHearted(list.includes(data?.topic?.id));')
    NewLines = @('      const topicId = data?.topic?.id;', '      setHearted(topicId ? list.includes(topicId) : false);')
}
$patches += @{
    RelPath  = 'src/components/app/push-notification-manager.tsx'
    Note     = 'cast تایپ برای vibrate'
    OldLines = @(
        "              new Notification('وکیلو - وقت مطالعه!', {",
        "                body: 'سلام! ماموریت‌های امروز منتظرت هستند. بیا با هم پیشرفت کنیم!',",
        "                icon: '/icon-256.png',",
        "                badge: '/icon-192.png',",
        "                dir: 'rtl',",
        "                lang: 'fa',",
        "                tag: 'vakilo-daily',",
        "                vibrate: [100, 50, 100],",
        "              });"
    )
    NewLines = @(
        "              new Notification('وکیلو - وقت مطالعه!', ({",
        "                body: 'سلام! ماموریت‌های امروز منتظرت هستند. بیا با هم پیشرفت کنیم!',",
        "                icon: '/icon-256.png',",
        "                badge: '/icon-192.png',",
        "                dir: 'rtl',",
        "                lang: 'fa',",
        "                tag: 'vakilo-daily',",
        "                vibrate: [100, 50, 100],",
        "              } as NotificationOptions & { vibrate: number[] }));"
    )
}

# ─────────────────────────────────────────────────────────────
#  مرحلهٔ ۱ — بررسی خشک: همه‌چیز سالم است؟
# ─────────────────────────────────────────────────────────────
function Read-Normalized([string]$Path) {
    $bytes = [System.IO.File]::ReadAllBytes($Path)
    try { $text = [System.Text.Encoding]::UTF8.GetString($bytes) } catch { $text = [System.IO.File]::ReadAllText($Path) }
    return ($text -replace "`r`n", "`n")
}

Write-Host "`n=== مرحلهٔ ۱ از ۲ — بررسی خشک (هیچ فایلی تغییر نمی‌کند) ===`n" -ForegroundColor Cyan

$problems = @()
foreach ($pt in $patches) {
    $p = Join-Path $root $pt.RelPath
    if (-not (Test-Path $p)) {
        Write-Host "✗ MISSING  $($pt.RelPath)" -ForegroundColor Red
        $problems += "MISSING: $($pt.RelPath)"
        continue
    }
    $text = Read-Normalized $p
    $oldBlock = ($pt.OldLines -join "`n")
    if (-not $text.Contains($oldBlock)) {
        Write-Host "✗ NO-MATCH $($pt.RelPath)  ($($pt.Note))" -ForegroundColor Yellow
        $problems += "NO-MATCH: $($pt.RelPath)"
        continue
    }
    if ($text.IndexOf($oldBlock) -ne $text.LastIndexOf($oldBlock)) {
        Write-Host "✗ AMBIGUOUS $($pt.RelPath) (بیش از یک جا پیدا شد)" -ForegroundColor Red
        $problems += "AMBIGUOUS: $($pt.RelPath)"
        continue
    }
    Write-Host "✓ آماده    $($pt.RelPath)" -ForegroundColor Green
}

if ($problems.Count -gt 0) {
    Write-Host "`n=== متوقف شد — هیچ فایلی تغییر نکرد ===`n" -ForegroundColor Red
    Write-Host "  $($problems.Count) از $($patches.Count) فایل با نسخهٔ آزمایش‌شده فرق دارد:" -ForegroundColor Red
    foreach ($pr in $problems) { Write-Host "    - $pr" -ForegroundColor Red }
    Write-Host "`n  همین خروجی را برای دستیار بفرست؛ او الگوی دقیق فایل تو را می‌سازد." -ForegroundColor Yellow
    Write-Host "  (چون هیچ فایلی دست نخورده، نیازی به هیچ برگشتی نیست.)`n" -ForegroundColor Yellow
    exit 1
}

# ─────────────────────────────────────────────────────────────
#  مرحلهٔ ۲ — نوشتن (فقط وقتی هر ۸ مورد سالم بود)
# ─────────────────────────────────────────────────────────────
Write-Host "`n=== مرحلهٔ ۲ از ۲ — نوشتن تغییرها ===`n" -ForegroundColor Cyan
$changed = @()
foreach ($pt in $patches) {
    $p = Join-Path $root $pt.RelPath
    $text = Read-Normalized $p
    $oldBlock = ($pt.OldLines -join "`n")
    $newBlock = ($pt.NewLines -join "`n")

    Copy-Item $p "$p.bak-1.9" -Force
    $newText = $text.Replace($oldBlock, $newBlock)
    [System.IO.File]::WriteAllText($p, $newText, (New-Object System.Text.UTF8Encoding($false)))
    $changed += $pt.RelPath
    Write-Host "✓ PATCHED  $($pt.RelPath)   — $($pt.Note)" -ForegroundColor Green
}

# ─────────────────────────────────────────────────────────────
#  برگشت دقیق (فقط همین فایل‌ها)
# ─────────────────────────────────────────────────────────────
# cubic round 2 (P2): Move-Item errors are non-terminating by default, so the
# generated script could still print [OK] after a failed restore. Each move now
# uses -ErrorAction Stop and the script stops on the first failure.
$undoLines = ($changed | ForEach-Object { "Move-Item -Force -ErrorAction Stop '$_.bak-1.9' '$_'" }) -join '; '
$undoFile  = Join-Path $root 'UNDO-FIXES-1.9.ps1'
@"
# برگشت دقیق تغییرهای گام ۱.۹ — فقط ۸ فایل همین اسکریپت را برمی‌گرداند.
# هیچ تغییر دیگری (مثل tsconfig.json یا کارهای بعدی‌ات) دست نمی‌خورد.
$ErrorActionPreference = 'Stop'
try {
$undoLines
} catch {
  Write-Host ('  [!!] restore FAILED: ' + $_.Exception.Message) -ForegroundColor Red
  Write-Host '       Nothing else was touched. Send this line to your assistant.' -ForegroundColor Yellow
  exit 1
}
Write-Host '  [OK] 8 files restored from .bak-1.9' -ForegroundColor Green
"@ | Set-Content $undoFile -Encoding UTF8

Write-Host "`n=== پایان. هر ۸ فایل اصلاح شد ===`n" -ForegroundColor Green
Write-Host "  اگر خواستی برگردانی (فقط همین ۸ فایل):" -ForegroundColor Yellow
Write-Host "     powershell -ExecutionPolicy Bypass -File .\UNDO-FIXES-1.9.ps1" -ForegroundColor Yellow
Write-Host "`n  حالا اجرا کن:  docker exec vakilay-dev npx tsc --noEmit`n" -ForegroundColor Cyan
exit 0
