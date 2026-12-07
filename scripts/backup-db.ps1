# ==============================================================
#  VAKILAY -- STEP 1.3 (نسخهٔ ۲ — بعد از ریویو cubic) : BACKUP دیتابیس
#  Usage (from D:\Vakilay\project):
#      powershell -ExecutionPolicy Bypass -File .\scripts\backup-db.ps1
#  Result: backups\vakilay-YYYYMMDD-HHmmss-fff.db  + SHA256 printed
#
#  🛠️ سه اصلاح نسبت به نسخهٔ ۱ (ریویو cubic روی PR #2):
#    P2-۱  زمان با «ثانیه و میلی‌ثانیه» → دو بکاپ در یک دقیقه هم‌پوشانی نمی‌کنند
#    P1-۲  اسکریپت خودش در .gitignore این مسیر را تضمین می‌کند → DB با
#           «git add -A» وارد گیت نمی‌شود (دادهٔ ۶۹۲ کاربر)
#    P1-۳  بکاپ با «snapshot» سازگار SQLite گرفته می‌شود (VACUUM INTO) نه
#           کپی خام؛ اگر برنامه در حال نوشتن باشد، فایل نیمه‌نوشته نمی‌شود
# ==============================================================
$ErrorActionPreference = "Stop"

$db      = Join-Path $PWD "db\vakilay.db"
$backDir = Join-Path $PWD "backups"

if (-not (Test-Path $db)) {
    Write-Host "  [!!] db\vakilay.db not found. Run from D:\Vakilay\project" -ForegroundColor Red
    exit 1
}

# ---------- P1-۲ : guarantee the ignore rule exists in .gitignore ----------
$gitignore = Join-Path $PWD ".gitignore"
$needRule  = "backups/"
$ignoreOk  = $false
if (Test-Path $gitignore) {
    $lines = Get-Content $gitignore
    foreach ($l in $lines) {
        $t = $l.Trim().TrimStart("/")
        if ($t -eq "backups/" -or $t -eq "backups") { $ignoreOk = $true }
    }
}
if (-not $ignoreOk) {
    Add-Content -Path $gitignore -Value "`n# Vakilay: database backups must never enter git`nbackups/`ndb/*.db" -Encoding UTF8
    Write-Host "  [~~] .gitignore did not ignore 'backups/' - added it now (anti data-leak)" -ForegroundColor Yellow
} else {
    Write-Host "  [OK] .gitignore already ignores backups/" -ForegroundColor Green
}

# ---------- staging ----------
if (-not (Test-Path $backDir)) { New-Item -ItemType Directory -Path $backDir | Out-Null }

# P2-۱ : seconds + milliseconds -> never overwrite an earlier restore point
$stamp   = (Get-Date).ToString("yyyyMMdd-HHmmss-fff")
$out     = Join-Path $backDir "vakilay-$stamp.db"
$tmpName = "vakilay-$stamp.snapshotting.db"          # temp name INSIDE container
$tmpWin  = Join-Path $backDir $tmpName

Write-Host ""
Write-Host "  VAKILAY -- backup database" -ForegroundColor Cyan

# ---------- P1-۳ : consistent snapshot while the app is running ----------
$running = $false
$dockerOk = $null -ne (Get-Command docker -ErrorAction SilentlyContinue)
if ($dockerOk) {
    $state = ""
    try { $state = (docker inspect -f "{{.State.Running}}" vakilay-dev 2>$null) } catch { $state = "" }
    if ("$state".Trim() -eq "true") { $running = $true }
}

if ($running) {
    Write-Host "  [*] container is running -> taking an online snapshot (VACUUM INTO)..." -ForegroundColor Cyan
    docker exec vakilay-dev node scripts/snapshot-db.mjs "/app/backups/$tmpName"
    if ($LASTEXITCODE -ne 0) {
        Write-Host "  [!!] snapshot failed. NOTHING was written to db\vakilay.db." -ForegroundColor Red
        Write-Host "       Fix: run .\stop-dev.ps1 and run this script again (offline copy)." -ForegroundColor Yellow
        exit 1
    }
    Move-Item $tmpWin $out -Force
} else {
    Write-Host "  [*] container is stopped -> plain file copy is safe" -ForegroundColor Cyan
    Copy-Item $db $out -Force
}

# ---------- verify ----------
$h    = (Get-FileHash $out -Algorithm SHA256).Hash.ToLower()
$size = [math]::Round((Get-Item $out).Length / 1MB, 1)
Write-Host ""
Write-Host "  [OK] backup created: backups\$((Split-Path $out -Leaf))  ($size MB)" -ForegroundColor Green
Write-Host "  SHA256: $h" -ForegroundColor Cyan
Write-Host ""
Write-Host "  This file is IGNORED by git and must be uploaded to Google Drive only." -ForegroundColor DarkGray
Write-Host ""
exit 0
