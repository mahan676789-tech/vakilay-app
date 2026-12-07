# ==============================================================
#  Vakilay  --  STEP 0.8 (part 2)  :  BUILD the Docker image
#  Run from  D:\Vakilay\project :
#      powershell -ExecutionPolicy Bypass -File .\build-only.ps1
#
#  This script does ONE thing: builds the dev image.
#  No git, no commits, no pushing.  Safe to run many times.
#  ASCII only on purpose (Persian breaks the old console).
# ==============================================================
$ErrorActionPreference = "Continue"
function Say($t) { Write-Host ""; Write-Host "  [*]  $t" -ForegroundColor Cyan }
function Ok ($t) { Write-Host "  [OK] $t" -ForegroundColor Green }
function Bad($t) { Write-Host "  [!!] $t" -ForegroundColor Red }

Write-Host ""
Write-Host "==================================================" -ForegroundColor Cyan
Write-Host "   VAKILAY  --  STEP 0.8 :  DOCKER IMAGE BUILD" -ForegroundColor Cyan
Write-Host "==================================================" -ForegroundColor Cyan

# 0) right folder?
Say "Checking folder: $PWD"
if (-not (Test-Path "package.json") -or -not (Test-Path "src")) {
    Bad "package.json / src not found. Open PowerShell in D:\Vakilay\project."
    exit 1
}
Ok "package.json + src found"

# 1) the files the build needs
$need = @("Dockerfile.dev", "docker-compose.dev.yml", ".dockerignore", ".npmrc", "package-lock.json")
foreach ($f in $need) {
    if (Test-Path ".\$f") { Ok $f } else { Bad "MISSING: $f  (step-0.8 zip not extracted?)"; exit 1 }
}
if (-not (Test-Path "db\vakilay.db")) { Bad "db\vakilay.db missing"; exit 1 }
Ok "db\vakilay.db present"

# 2) is the Docker engine up?
Say "Checking Docker engine..."
docker info --format '{{.ServerVersion}}' 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
    Bad "Docker engine is NOT running. Open Docker Desktop, wait until it is ready, run again."
    exit 1
}
Ok "Docker engine is running"

# 3) build
Say "Building obraz (first time 3-6 minutes). Lines scrolling = normal."
docker compose -f docker-compose.dev.yml build
$rc = $LASTEXITCODE

Write-Host ""
Write-Host "--------------------------------------------------"
if ($rc -eq 0) {
    Ok "BUILD OK  --  the image is ready"
    Write-Host ""
    Write-Host " STOP HERE.  Step 0.9 is the next message from your assistant." -ForegroundColor Yellow
} else {
    Bad "BUILD FAILED (exit $rc)"
    Write-Host ""
    Write-Host " Copy the LAST 40 lines above and send them to your assistant."
    Write-Host " Good to include: the line that starts with 'ERROR' or '#N' plus 5 lines after it." -ForegroundColor Yellow
}
Write-Host "--------------------------------------------------"
Write-Host ""
# cubic review fix: return the real build status (was always 0)
exit $rc
