# ==============================================================
#  Vakilay  --  STEP 0.8  :  Docker development environment
#  Run from  D:\Vakilay\project  in PowerShell:
#      powershell -ExecutionPolicy Bypass -File .\setup-docker.ps1
#  ASCII only on purpose (Persian breaks the old PowerShell console).
# ==============================================================
$ErrorActionPreference = "Stop"
function Say($t) { Write-Host ""; Write-Host "  [*]  $t" -ForegroundColor Cyan }
function Ok ($t) { Write-Host "  [OK] $t" -ForegroundColor Green }
function Bad($t) { Write-Host "  [!!] $t" -ForegroundColor Red }

# this bundle IS the set of new files
$NewFiles = @(
    "Dockerfile.dev",
    "docker-compose.dev.yml",
    ".dockerignore",
    ".npmrc",
    "package-lock.json",
    "scripts\dev-up.sh",
    "scripts\dev-down.sh",
    "scripts\dev-reset.sh"
)

Write-Host ""
Write-Host "==================================================" -ForegroundColor Cyan
Write-Host "   VAKILAY  --  STEP 0.8 :  DOCKER SETUP" -ForegroundColor Cyan
Write-Host "==================================================" -ForegroundColor Cyan

# ----------------------------------------------------------------
# 0) right folder?
# ----------------------------------------------------------------
Say "Checking folder: $PWD"
if (-not (Test-Path "package.json") -or -not (Test-Path "src")) {
    Bad "package.json / src not found. Open PowerShell in D:\Vakilay\project and run again."
    exit 1
}
Ok "package.json + src found"

# ----------------------------------------------------------------
# 1) are the new files in place? (they come with this bundle)
# ----------------------------------------------------------------
Say "Checking the new Docker files..."
$missing = @()
foreach ($f in $NewFiles) {
    if (Test-Path ".\$f") { Ok "$f" } else { $missing += $f; Bad "MISSING: $f" }
}
if ($missing.Count -gt 0) {
    Bad "Extract the whole step-0.8 zip INTO D:\Vakilay\project (overwrite) and run again."
    exit 1
}

# ----------------------------------------------------------------
# 2) sanity of the two important values
# ----------------------------------------------------------------
Say "Checking DATABASE_URL used inside the container..."
$compose = Get-Content "docker-compose.dev.yml" -Raw
if ($compose -match 'DATABASE_URL=file:\.\./db/vakilay\.db') {
    Ok "compose uses the prisma-relative path (../db/vakilay.db)"
} else {
    Bad "docker-compose.dev.yml does not contain the expected DATABASE_URL"
    exit 1
}
if (-not (Test-Path "db\vakilay.db")) {
    Bad "db\vakilay.db is missing - restore it first!"
    exit 1
}
Ok ("db\vakilay.db present ({0:N0} MB)" -f ((Get-Item "db\vakilay.db").Length / 1MB))

# ----------------------------------------------------------------
# 3) save the new files in git (so nothing is ever lost)
#    NOTE: git prints progress on stderr; in PowerShell that would
#    look like a red error.  We capture everything instead.
# ----------------------------------------------------------------
Say "Saving the new files in git..."
# cubic review fix (P1): git add used to include the WHOLE scripts folder and
# `git commit` (no paths) committed whatever else was already staged.
# Now: only the exact bundle file list is added/committed, and a failed push is
# no longer reported as success.
$bundle = @("Dockerfile.dev","docker-compose.dev.yml",".dockerignore",".npmrc","package-lock.json")
foreach ($f in @("scripts\dev-up.sh","scripts\dev-down.sh","scripts\dev-reset.sh")) {
    if (Test-Path ".\$f") { $bundle += $f.Replace("\","/") }
}
cmd /c "git add -- $($bundle -join ' ') 2>&1" | Out-Null
if ($LASTEXITCODE -ne 0) { Bad "git add failed - nothing was committed"; exit 1 }

# commit ONLY the listed paths (never unrelated staged work)
# cubic round 2 (P2): a commit failure was treated as "nothing new" and the push
# was skipped - so the advertised recovery ("fix and run again") could never
# push an already-created local commit. Now we TELL APART:
#   - the three files were already committed before   -> just push
#   - the commit failed for a real reason             -> stop with the reason
$bundleArgs = $bundle -join ' '
$before = (cmd /c "git rev-parse HEAD 2>&1")
cmd /c "git commit -m ""chore(step-0.8): docker dev environment + npm lockfile"" -- $bundleArgs 2>&1" | Out-Null
$commitRc = $LASTEXITCODE
$after  = (cmd /c "git rev-parse HEAD 2>&1")

if ($commitRc -eq 0 -and "$before" -ne "$after") {
    Write-Host "  (commit created)" -ForegroundColor DarkGray
} elseif ($commitRc -eq 0) {
    Write-Host "  (files were already committed - pushing the existing commit)" -ForegroundColor Yellow
} else {
    # nothing staged for these paths = the normal "already saved" case
    $porcelain = (cmd /c "git status --porcelain -- $bundleArgs 2>&1") -join "`n"
    if ([string]::IsNullOrWhiteSpace($porcelain)) {
        Write-Host "  (nothing new to commit - the docker files are already in git)" -ForegroundColor Yellow
    } else {
        Bad "git commit FAILED (exit $commitRc) - these files are NOT saved yet:"
        Write-Host $porcelain -ForegroundColor Red
        Write-Host "     Send the lines above to your assistant. Nothing was pushed." -ForegroundColor Yellow
        exit 1
    }
}

# --- always attempt the push (also covers a previous failed push) ----------
$upstream = (cmd /c "git rev-parse --abbrev-ref --symbolic-full-name '@{u}' 2>&1")
if ($LASTEXITCODE -ne 0) {
    cmd /c "git push -u origin HEAD 2>&1" | Out-Null
} else {
    cmd /c "git push 2>&1" | Out-Null
}
if ($LASTEXITCODE -ne 0) {
    Bad "git push FAILED - your files are committed locally but NOT on GitHub."
    Write-Host "     Fix the error above (network/login), then RUN THIS SCRIPT AGAIN -" -ForegroundColor Yellow
    Write-Host "     it will detect the existing commit and push it (no duplicate commit)." -ForegroundColor Yellow
    exit 1
}
Ok "git: the docker files are committed and pushed"

# ----------------------------------------------------------------
# 4) Docker installed and running?
# ----------------------------------------------------------------
Say "Checking Docker Desktop..."
$dockerCmd = Get-Command docker -ErrorAction SilentlyContinue
if (-not $dockerCmd) {
    Bad "docker command not found."
    Write-Host "     Install Docker Desktop: https://www.docker.com/products/docker-desktop/"
    Write-Host "     During install keep 'Use WSL 2' checked, then RESTART Windows."
    Write-Host "     Open Docker Desktop once, wait for it to be ready, run this again."
    exit 1
}
$svc = docker info --format '{{.ServerVersion}}' 2>$null
if (-not $svc) {
    Bad "Docker Desktop is installed but the engine is NOT running."
    Write-Host "     Open 'Docker Desktop' from the Start menu, wait until the whale"
    Write-Host "     icon stops animating, then run this script again."
    exit 1
}
Ok "Docker engine $svc is running"

# ----------------------------------------------------------------
# 5) build the image  (first time ~3-6 minutes)
# ----------------------------------------------------------------
Say "Building the development image (first time takes 3-6 minutes)..."
docker compose -f docker-compose.dev.yml build
if ($LASTEXITCODE -ne 0) {
    Bad "docker build failed. Copy the last 30 lines and send them to your assistant."
    exit 1
}
Ok "image built"

Write-Host ""
Write-Host "==================================================" -ForegroundColor Green
Write-Host "   STEP 0.8 DONE  --  the image is ready" -ForegroundColor Green
Write-Host "==================================================" -ForegroundColor Green
Write-Host ""
Write-Host " Next (step 0.9) - start the site:"
Write-Host "     docker compose -f docker-compose.dev.yml up" -ForegroundColor Yellow
Write-Host ""
Write-Host " Then open in the browser:   http://localhost:3000"
Write-Host ""
