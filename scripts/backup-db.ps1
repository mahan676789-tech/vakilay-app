# ==============================================================
#  VAKILAY -- BACKUP the SQLite database
#  version 4 - ASCII only on purpose (see the note below)
#
#  Run from D:\Vakilay\project :
#      powershell -ExecutionPolicy Bypass -File .\scripts\backup-db.ps1
#
#  Result: backups\vakilay-YYYYMMDD-HHmmss-fff.db  + SHA256
#
#  ---------------------------------------------------------------
#  WHY THIS FILE IS 100% ENGLISH / ASCII
#  Windows PowerShell 5.1 reads .ps1 files as ANSI unless the file
#  starts with a UTF-8 BOM. Persian text without a BOM is destroyed
#  at parse time ("The string is missing the terminator") and the
#  whole script refuses to run. Rather than rely on a hidden BOM
#  character (which any editor or zip tool can strip), this script
#  keeps every string in plain English. Messages are kept short and
#  simple so they are easy to read.
#  ---------------------------------------------------------------
#
#  SAFETY RULES BUILT IN (from two rounds of code review):
#   P1  "unknown" state NEVER copies the file. A half-copied SQLite
#       file is a corrupt backup that LOOKS valid. We stop instead.
#   P1  A .gitignore does not untrack files already in the index.
#       We check `git ls-files` and refuse if a .db is tracked.
#   P1  Consistent snapshot (VACUUM INTO) instead of a raw copy.
#   P2  Timestamp has seconds + milliseconds (no same-minute clash).
# ==============================================================

param(
    # only when you are certain nothing is writing to the database
    [switch]$Offline
)

$ErrorActionPreference = "Stop"

$db      = Join-Path $PWD "db\vakilay.db"
$backDir = Join-Path $PWD "backups"

function Fail($msg) {
    Write-Host ""
    Write-Host "  [!!] $msg" -ForegroundColor Red
    Write-Host ""
    exit 1
}

if (-not (Test-Path $db)) { Fail "db\vakilay.db not found. Run from D:\Vakilay\project" }

# ---------- 1) .gitignore must ignore backups ----------
$gitignore = Join-Path $PWD ".gitignore"
$ignoreOk  = $false
if (Test-Path $gitignore) {
    foreach ($l in (Get-Content $gitignore)) {
        $t = $l.Trim().TrimStart("/")
        if ($t -eq "backups/" -or $t -eq "backups") { $ignoreOk = $true }
    }
}
if (-not $ignoreOk) {
    Add-Content -Path $gitignore -Value "`n# Vakilay: database backups must never enter git`nbackups/`ndb/*.db" -Encoding UTF8
    Write-Host "  [~~] .gitignore did not ignore backups/ - added it now" -ForegroundColor Yellow
} else {
    Write-Host "  [OK] .gitignore ignores backups/" -ForegroundColor Green
}

# ---------- 2) a .gitignore does NOT untrack an already-added .db ----------
$tracked = @()
if (Get-Command git -ErrorAction SilentlyContinue) {
    $inside = (git rev-parse --is-inside-work-tree 2>$null)
    if ("$inside".Trim() -eq "true") {
        $tracked = @(git ls-files -- backups db 2>$null | Where-Object { $_ -match '\.db$' })
    }
}
if ($tracked.Count -gt 0) {
    Write-Host ""
    Write-Host "  [!!] These DATABASE FILES ARE INSIDE GIT (they must not be):" -ForegroundColor Red
    foreach ($t in $tracked) { Write-Host "         $t" -ForegroundColor Red }
    Write-Host ""
    Write-Host "  .gitignore only ignores NEW files. A file that was already added" -ForegroundColor Yellow
    Write-Host "  must be removed from the index. Run this ONE command:" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "      git rm --cached $($tracked -join ' ')" -ForegroundColor White
    Write-Host ""
    Write-Host "  (The file stays on your disk - it only leaves git.)" -ForegroundColor DarkGray
    Write-Host ""
    exit 1
}

if (-not (Test-Path $backDir)) { New-Item -ItemType Directory -Path $backDir | Out-Null }

$stamp   = (Get-Date).ToString("yyyyMMdd-HHmmss-fff")
$out     = Join-Path $backDir "vakilay-$stamp.db"
$tmpName = "vakilay-$stamp.snapshotting.db"
$tmpWin  = Join-Path $backDir $tmpName

Write-Host ""
Write-Host "  VAKILAY -- backup database" -ForegroundColor Cyan

# ---------- 3) decide the method: running / stopped / unknown ----------
$state = "unknown"
$why   = ""

if ($null -eq (Get-Command docker -ErrorAction SilentlyContinue)) {
    $state = "unknown"
    $why   = "docker was not found on this computer"
} else {
    $raw = ""
    try { $raw = (docker inspect -f "{{.State.Running}}" vakilay-dev 2>$null | Out-String).Trim() } catch { $raw = "" }
    $inspectOk = ($LASTEXITCODE -eq 0)
    if (-not $inspectOk) {
        $state = "unknown"
        $why   = "the vakilay-dev container does not exist (or docker inspect failed)"
    } elseif ($raw -eq "true") {
        $state = "running"
    } elseif ($raw -eq "false") {
        $state = "nobody-writes"
    } else {
        $state = "unknown"
        $why   = "docker gave an unexpected answer: '$raw'"
    }
}

switch ($state) {
    "running" {
        Write-Host "  [*] container is running -> online snapshot (VACUUM INTO)..." -ForegroundColor Cyan
        docker exec vakilay-dev node scripts/snapshot-db.mjs "/app/backups/$tmpName"
        if ($LASTEXITCODE -ne 0) {
            Fail "snapshot failed. db\vakilay.db was NOT modified. Read the error above and try again."
        }
        Move-Item $tmpWin $out -Force
    }
    "nobody-writes" {
        Write-Host "  [*] container is stopped -> nothing can be writing -> plain copy is safe" -ForegroundColor Cyan
        Copy-Item $db $out -Force
    }
    default {
        if (-not $Offline) {
            Write-Host ""
            Write-Host "  [!!] STOPPED - I cannot prove that nothing is writing to the database." -ForegroundColor Red
            Write-Host ""
            Write-Host "       Reason: $why" -ForegroundColor Yellow
            Write-Host "       A raw copy taken now could be half-written (a corrupt backup" -ForegroundColor Yellow
            Write-Host "       that still LOOKS valid). So NO file was created." -ForegroundColor Yellow
            Write-Host "       db\vakilay.db is untouched." -ForegroundColor DarkGray
            Write-Host ""
            Write-Host "       Three safe options - pick one:" -ForegroundColor Cyan
            Write-Host "         1) Start the site with docker, then run this script again (best):" -ForegroundColor Cyan
            Write-Host "              .\run-dev.ps1" -ForegroundColor White
            Write-Host "         2) If you are sure the site is fully closed, allow it yourself:" -ForegroundColor Cyan
            Write-Host "              powershell -ExecutionPolicy Bypass -File .\scripts\backup-db.ps1 -Offline" -ForegroundColor White
            Write-Host "         3) Manual, safest, works with the container up:" -ForegroundColor Cyan
            Write-Host "              docker exec vakilay-dev node scripts/snapshot-db.mjs /app/backups/manual.db" -ForegroundColor White
            Write-Host ""
            exit 1
        }

        # -Offline given: still refuse if the file is demonstrably held open
        $heldOpen = $false
        try {
            $probe = [System.IO.File]::Open($db, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::None)
            $probe.Close()
        } catch {
            $heldOpen = $true
        }
        if ($heldOpen) {
            Fail "the database file is OPEN by another process right now. Close the site, then run again."
        }
        Write-Host "  [~~] -Offline given and the file is not held open -> copying as requested" -ForegroundColor Yellow
        Copy-Item $db $out -Force
    }
}

# ---------- 4) verify ----------
$h    = (Get-FileHash $out -Algorithm SHA256).Hash.ToLower()
$size = [math]::Round((Get-Item $out).Length / 1MB, 1)
Write-Host ""
Write-Host "  [OK] backup created: backups\$((Split-Path $out -Leaf))  ($size MB)" -ForegroundColor Green
Write-Host "  SHA256: $h" -ForegroundColor Cyan
Write-Host ""
Write-Host "  This file is IGNORED by git. Upload it to Google Drive only." -ForegroundColor DarkGray
Write-Host ""
exit 0
