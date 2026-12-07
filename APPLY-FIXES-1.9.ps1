# اصلاح خودکار همهٔ خطاهای TypeScript — گام ۱.۹
# این فایل را در ریشهٔ پروژه (D:\Vakilay\project) بگذار و اجرا کن:
#     powershell -ExecutionPolicy Bypass -File .\APPLY-FIXES-1.9.ps1
# هر ۸ فایل قبل از تغییر، با پسوند ".bak-1.9" پشتیبان می‌شوند.
# اگر چیزی ناجور شد:  git restore .   (سراسر برمی‌گردد)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

function Patch-File {
    param([string]$RelPath, [string[]]$OldLines, [string[]]$NewLines, [string]$Note)
    $p = Join-Path $root $RelPath
    if (-not (Test-Path $p)) { Write-Host "✗ MISSING  $RelPath" -ForegroundColor Red; return $false }

    $bytes = [System.IO.File]::ReadAllBytes($p)
    try { $text = [System.Text.Encoding]::UTF8.GetString($bytes) } catch { $text = [System.IO.File]::ReadAllText($p) }
    $text = $text -replace "`r`n", "`n"

    $oldBlock = ($OldLines -join "`n")
    $newBlock = ($NewLines -join "`n")

    if (-not $text.Contains($oldBlock)) {
        Write-Host "✗ NO-MATCH $RelPath  ($Note)" -ForegroundColor Yellow
        return $false
    }
    if ($text.IndexOf($oldBlock) -ne $text.LastIndexOf($oldBlock)) {
        Write-Host "✗ AMBIGUOUS $RelPath (بیش از یک جا پیدا شد) — دست نزدم" -ForegroundColor Red
        return $false
    }

    Copy-Item $p "$p.bak-1.9" -Force
    $newText = $text.Replace($oldBlock, $newBlock)
    [System.IO.File]::WriteAllText($p, $newText, (New-Object System.Text.UTF8Encoding($false)))
    Write-Host "✓ PATCHED  $RelPath   — $Note" -ForegroundColor Green
    return $true
}

Write-Host "`n=== اعمال اصلاحات TypeScript (گام ۱.۹) ===`n" -ForegroundColor Cyan

# ۱) next.config.ts — حذف گزینهٔ reportFilename که در تایپ bundle-analyzer 16 نیست
Patch-File -RelPath 'next.config.ts' `
    -OldLines @('  analyzerMode: "static",', '  reportFilename: "../analyze/<name>.html",', '});') `
    -NewLines @('  analyzerMode: "static",', '});') `
    -Note 'حذف گزینهٔ پشتیبانی‌نشده'

# ۲) exam/submit — حذف spread روی مقدار احتمالاً undefined
Patch-File -RelPath 'src/app/api/exam/submit/route.ts' `
    -OldLines @('      bySubject[subjectTitle] = { correct: 0, wrong: 0, unanswered: 0, total: 0, ...bySubject[subjectTitle] };') `
    -NewLines @('      bySubject[subjectTitle] = { correct: 0, wrong: 0, unanswered: 0, total: 0 };') `
    -Note 'حذف spread بی‌اثر'

# ۳) builder-view — تایپ صریح برای دو نقشه
Patch-File -RelPath 'src/components/app/builder-view.tsx' `
    -OldLines @(
        "              const labels = { easy: 'آسان', medium: 'متوسط', hard: 'دشوار' };",
        "              const colors = { easy: 'bg-[var(--gold)]', medium: 'bg-[var(--gold-dark)]', hard: 'bg-[var(--gold)]' };"
    ) `
    -NewLines @(
        "              const labels: Record<string, string> = { easy: 'آسان', medium: 'متوسط', hard: 'دشوار' };",
        "              const colors: Record<string, string> = { easy: 'bg-[var(--gold)]', medium: 'bg-[var(--gold-dark)]', hard: 'bg-[var(--gold)]' };"
    ) `
    -Note 'تایپ Record<string,string>'

# ۴) exam-player — تایپ پارامتر
Patch-File -RelPath 'src/components/app/exam-player.tsx' `
    -OldLines @('      onNavigate={(idx) => setReviewIndex(idx)}') `
    -NewLines @('      onNavigate={(idx: number) => setReviewIndex(idx)}') `
    -Note 'تایپ صریح idx'

# ۵) leaderboard-view — id در تایپ محلی
Patch-File -RelPath 'src/components/app/leaderboard-view.tsx' `
    -OldLines @('interface LeaderboardEntry {') `
    -NewLines @('interface LeaderboardEntry {', '  id: string;') `
    -Note 'افزودن فیلد id'

# ۶) leaderboard API — id در پاسخ
Patch-File -RelPath 'src/app/api/leaderboard/route.ts' `
    -OldLines @('  const list = entries.map((e, idx) => ({') `
    -NewLines @('  const list = entries.map((e, idx) => ({', '    id: e.id,') `
    -Note 'ارسال id به کلاینت'

# ۷) lesson-view — گارد undefined
Patch-File -RelPath 'src/components/app/lesson-view.tsx' `
    -OldLines @('      setHearted(list.includes(data?.topic?.id));') `
    -NewLines @('      const topicId = data?.topic?.id;', '      setHearted(topicId ? list.includes(topicId) : false);') `
    -Note 'چک وجود شناسه'

# ۸) push-notification-manager — vibrate معتبر است اما در تایپ DOM نیست → کل بلوک یک‌جا
$notifOld = @(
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
$notifNew = @(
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
Patch-File -RelPath 'src/components/app/push-notification-manager.tsx' -OldLines $notifOld -NewLines $notifNew -Note 'cast تایپ برای vibrate'

Write-Host "`n=== پایان. حالا اجرا کن:  docker exec vakilay-dev npx tsc --noEmit ===`n" -ForegroundColor Cyan
