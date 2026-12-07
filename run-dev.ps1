# ==============================================================
#  Vakilay  --  STEP 0.9  :  RUN the site in Docker
#  Run from  D:\Vakilay\project :
#      powershell -ExecutionPolicy Bypass -File .\run-dev.ps1
#
#  What it does:
#    1) short pre-flight checks
#    2) builds the image if it is not built yet
#    3) starts the container in the BACKGROUND (log file kept)
#    4) waits up to 3 minutes for http://localhost:3000 to answer
#    5) tells you clearly: OK or FAILED + where the log is
#
#  When it says STEP 0.9 OK -> open the browser at http://localhost:3000
#  To stop the site later:   powershell -ExecutionPolicy Bypass -File .\stop-dev.ps1
#  ASCII only (Persian breaks the old PowerShell console).
# ==============================================================
$ErrorActionPreference = "Continue"
function Say($t) { Write-Host ""; Write-Host "  [*]  $t" -ForegroundColor Cyan }
function Ok ($t) { Write-Host "  [OK] $t" -ForegroundColor Green }
function Bad($t) { Write-Host "  [!!] $t" -ForegroundColor Red }
function Warn($t) { Write-Host "  [~~] $t" -ForegroundColor Yellow }

Write-Host ""
Write-Host "==================================================" -ForegroundColor Cyan
Write-Host "   VAKILAY  --  STEP 0.9 :  START THE SITE" -ForegroundColor Cyan
Write-Host "==================================================" -ForegroundColor Cyan

# ----------------------------------------------------------------
# 1) pre-flight
# ----------------------------------------------------------------
Say "Checking folder and files..."
if (-not (Test-Path "package.json") -or -not (Test-Path "src")) {
    Bad "package.json / src not found. Open PowerShell in D:\Vakilay\project."
    exit 1
}
if (-not (Test-Path "db\vakilay.db")) { Bad "db\vakilay.db missing"; exit 1 }
Ok "project files present"

docker info --format '{{.ServerVersion}}' 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
    Bad "Docker engine is NOT running. Open Docker Desktop, wait until ready, run again."
    exit 1
}
Ok "Docker engine is running"

# ----------------------------------------------------------------
# 2) build only if needed
# ----------------------------------------------------------------
$imgs = docker images --format "{{.Repository}}:{{.Tag}}" 2>$null
$hasImage = ($imgs | Select-String -Pattern "project|app" -Quiet)
if (-not $hasImage) {
    Warn "Image not found - building now (3-6 minutes first time)..."
    docker compose -f docker-compose.dev.yml build
    if ($LASTEXITCODE -ne 0) { Bad "Build failed - send the last 40 lines."; exit 1 }
    Ok "build finished"
} else {
    Ok "image already built"
}

# ----------------------------------------------------------------
# 3) make sure nothing old is running on port 3000
# ----------------------------------------------------------------
Say "Making sure the old container is not running..."
docker compose -f docker-compose.dev.yml down 2>$null | Out-Null
Ok "clean start"

# ----------------------------------------------------------------
# 4) start in the background, logs to dev-run.log
# ----------------------------------------------------------------
Say "Starting Vakilay (background)..."
docker compose -f docker-compose.dev.yml up -d

if ($LASTEXITCODE -ne 0) {
    Bad "Container did not start. The last 40 lines:"
    docker compose -f docker-compose.dev.yml logs --tail 40
    exit 1
}
Ok "container is up"

# ----------------------------------------------------------------
# 5) wait for the site to answer (up to 3 minutes)
# ----------------------------------------------------------------
Say "Waiting for the site to become ready (first start compiles, up to 5 min)..."
# cubic review fix: ONE overall deadline (5 min). Each request and each sleep is
# capped to whatever time is left, so a hung request cannot stretch the wait to
# ~10 minutes like the old 60 x (5s sleep + 5s request) loop could.
$ok = $false
$startedAt = Get-Date
$budgetMin = 5
$deadline = $startedAt.AddMinutes($budgetMin)
while ((Get-Date) -lt $deadline) {
    $remaining = [int][math]::Floor(($deadline - (Get-Date)).TotalSeconds)
    if ($remaining -le 0) { break }
    Start-Sleep -Seconds ([math]::Min(5, $remaining))
    $remaining = [int][math]::Floor(($deadline - (Get-Date)).TotalSeconds)
    if ($remaining -le 0) { break }
    try {
        $r = Invoke-WebRequest -Uri "http://localhost:3000/" -UseBasicParsing -TimeoutSec ([math]::Min(5, [math]::Max(1, $remaining)))
        if ($r.StatusCode -ge 200 -and $r.StatusCode -lt 400) { $ok = $true; break }
    } catch { }
    # cubic round 2 (P3): REAL elapsed time since the wait started, so the
    # seconds spent inside Invoke-WebRequest are included (the old counter
    # only added up the sleeps and under-reported elapsed time).
    $elapsed = [int][math]::Floor(((Get-Date) - $startedAt).TotalSeconds)
    Write-Host ("     ... still starting ({0}s of {1}s)" -f $elapsed, ($budgetMin * 60))
}

Write-Host ""
if ($ok) {
    Write-Host "==================================================" -ForegroundColor Green
    Write-Host "   STEP 0.9 OK  --  THE SITE IS RUNNING" -ForegroundColor Green
    Write-Host "==================================================" -ForegroundColor Green
    Write-Host ""
    Write-Host " Open in the browser:   http://localhost:3000" -ForegroundColor Yellow
    Write-Host ""
    Write-Host " Useful commands later:"
    Write-Host "   docker compose -f docker-compose.dev.yml logs -f   (watch logs, Ctrl+C to exit)"
    Write-Host "   powershell -ExecutionPolicy Bypass -File .\stop-dev.ps1   (stop the site)"
} else {
    Bad "The site did not answer within 5 minutes."
    Write-Host ""
    Write-Host " Last 50 log lines:"
    Write-Host " --------------------------------------------------"
    docker compose -f docker-compose.dev.yml logs --tail 50
    Write-Host " --------------------------------------------------"
    Write-Host " Copy everything between the two dashed lines and send it to your assistant."
    Write-Host ""
    exit 1   # cubic review fix: do not report success for a failed launch
}
Write-Host ""
