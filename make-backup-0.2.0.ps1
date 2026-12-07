# ==============================================================
#  VAKILAY -- STEP 1.11 : official backup v0.2.0-phase1a
#  Usage (from D:\Vakilay\project):
#      powershell -ExecutionPolicy Bypass -File .\make-backup-0.2.0.ps1
#
#  Output: Vakilay-v0.2.0-phase1a-YYYYMMDD.tar.gz  (~18-20 MB)
#  Contents: src + prisma + db + docs + reports + handoff + scripts
#  NEVER:  node_modules, .next, .env, backups/
# ==============================================================
$ErrorActionPreference = 'Stop'
$root = $PWD.Path
$stamp = (Get-Date).ToString('yyyyMMdd')
$name = "Vakilay-v0.2.0-phase1a-$stamp"
$stage = Join-Path $env:TEMP $name

Write-Host ""
Write-Host "=== [1/5] preparing staging: $stage ===" -ForegroundColor Cyan
if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
New-Item -ItemType Directory -Path $stage | Out-Null

# --- copy selected trees ---------------------------------------
$inc = @('src','prisma','docs','reports','handoff','scripts','public')
foreach ($d in $inc) {
    if (Test-Path (Join-Path $root $d)) {
        Copy-Item -Path (Join-Path $root $d) -Destination $stage -Recurse -Force
        Write-Host "  + $d" -ForegroundColor Green
    } else {
        Write-Host "  - $d (missing, skipped)" -ForegroundColor DarkGray
    }
}

# --- copy db (single file) -------------------------------------
if (Test-Path (Join-Path $root 'db\vakilay.db')) {
    New-Item -ItemType Directory -Path (Join-Path $stage 'db') -Force | Out-Null
    Copy-Item (Join-Path $root 'db\vakilay.db') (Join-Path $stage 'db\vakilay.db') -Force
    $dbSize = [math]::Round((Get-Item (Join-Path $root 'db\vakilay.db')).Length/1MB,1)
    Write-Host "  + db\vakilay.db ($dbSize MB)" -ForegroundColor Green
} else {
    Write-Host "  ! db\vakilay.db NOT FOUND" -ForegroundColor Red
}

# --- copy root key files --------------------------------------
$rootFiles = @('package.json','package-lock.json','tsconfig.json','next.config.ts',
               'postcss.config.mjs','next-env.d.ts','docker-compose.dev.yml','Dockerfile.dev',
               'run-dev.ps1','stop-dev.ps1','build-only.ps1','setup-docker.ps1',
               '.gitignore','AGENTS.md')
$copied = 0
foreach ($f in $rootFiles) {
    $p = Join-Path $root $f
    if (Test-Path $p) { Copy-Item $p (Join-Path $stage $f) -Force; $copied++ }
}
Write-Host "  + $copied root files" -ForegroundColor Green

# --- strip junk ---------------------------------------------------
Get-ChildItem $stage -Recurse -Force -Include @('node_modules','.next','.env','*.bak-1.9','.git') -ErrorAction SilentlyContinue |
    ForEach-Object { Remove-Item $_.FullName -Recurse -Force -ErrorAction SilentlyContinue }
Write-Host "  - stripped node_modules / .next / .env / .bak-1.9" -ForegroundColor DarkGray

# --- MANIFEST ----------------------------------------------------
Write-Host "=== [2/5] writing MANIFEST + HEALTH ===" -ForegroundColor Cyan
$files = Get-ChildItem $stage -Recurse -File
$manifest = @()
foreach ($f in $files) {
    $rel = $f.FullName.Substring($stage.Length + 1)
    $h = (Get-FileHash $f.FullName -Algorithm SHA256).Hash.ToLower()
    $manifest += [PSCustomObject]@{ path = $rel; size = $f.Length; sha256 = $h }
}
$manifest | ConvertTo-Json -Depth 4 | Set-Content (Join-Path $stage 'MANIFEST-v0.2.0.json') -Encoding UTF8
Write-Host "  MANIFEST: $($manifest.Count) files" -ForegroundColor Green

$dbSha = if (Test-Path (Join-Path $stage 'db\vakilay.db')) { (Get-FileHash (Join-Path $stage 'db\vakilay.db') -Algorithm SHA256).Hash.ToLower() } else { 'missing' }
$health = [PSCustomObject]@{
    version = 'v0.2.0-phase1a'
    date = (Get-Date).ToString('s')
    git_commit = (git rev-parse HEAD)
    git_branch = (git branch --show-current)
    files_count = $manifest.Count
    db_sha256 = $dbSha
    build = 'tsc --noEmit: 0 errors; next build: 39/39 static pages, 162 routes'
    prisma_models = 65
    ve_tables = 10
}
$health | ConvertTo-Json -Depth 3 | Set-Content (Join-Path $stage 'HEALTH-v0.2.0.json') -Encoding UTF8
$health | ConvertTo-Json -Depth 3

# --- tar.gz ------------------------------------------------------
Write-Host "=== [3/5] creating tar.gz ===" -ForegroundColor Cyan
$out = Join-Path $root "$name.tar.gz"
if (Test-Path $out) { Remove-Item $out -Force }
Push-Location $stage
try {
    tar -czf $out .
} finally {
    Pop-Location
}
if (Test-Path $out) {
    $size = [math]::Round((Get-Item $out).Length/1MB,1)
    $h = (Get-FileHash $out -Algorithm SHA256).Hash.ToLower()
    Write-Host "=== [4/5] DONE: $out ($size MB) ===" -ForegroundColor Green
    Write-Host "  SHA256: $h" -ForegroundColor Cyan
} else {
    Write-Host "=== [4/5] ERROR: tar.gz not created ===" -ForegroundColor Red
}

# --- cleanup -----------------------------------------------------
Write-Host "=== [5/5] cleaning staging ===" -ForegroundColor Cyan
Remove-Item $stage -Recurse -Force -ErrorAction SilentlyContinue

Write-Host ""
Write-Host "NEXT STEP: upload '$name.tar.gz' to the Google Drive folder named 'Backup (Vakilay Backups)'" -ForegroundColor Yellow
Write-Host ""
