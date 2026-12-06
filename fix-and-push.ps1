# ============================================================
#  fix-and-push.ps1  --  Vakilay Step 0.7 (final)
#  Repo: https://github.com/mahan676789-tech/vakilay-app.git
#  Run:  powershell -ExecutionPolicy Bypass -File .\fix-and-push.ps1
# ============================================================

$ErrorActionPreference = "Continue"
$REPO = "https://github.com/mahan676789-tech/vakilay-app.git"

function Line { Write-Host "--------------------------------------------------" -ForegroundColor DarkGray }
function OK   ($t) { Write-Host "  [OK]   $t" -ForegroundColor Green }
function BAD  ($t) { Write-Host "  [FAIL] $t" -ForegroundColor Red }
function INFO ($t) { Write-Host "  [..]   $t" -ForegroundColor Cyan }
function WARN ($t) { Write-Host "  [WARN] $t" -ForegroundColor Yellow }

Write-Host ""
Write-Host "==================================================" -ForegroundColor Magenta
Write-Host "   VAKILAY  --  STEP 0.7 :  PUSH TO GITHUB" -ForegroundColor Magenta
Write-Host "==================================================" -ForegroundColor Magenta
Write-Host ""

# ---- 0. Location check ----
Line
INFO "Checking folder: $(Get-Location)"
if (-not (Test-Path ".\package.json")) {
  BAD "package.json not found here."
  Write-Host "  You must run this from D:\Vakilay\project" -ForegroundColor Yellow
  Write-Host "  Type: cd D:\Vakilay\project   then run again." -ForegroundColor Yellow
  exit 1
}
if (-not (Test-Path ".\src")) { BAD "src folder missing"; exit 1 }
OK "package.json + src found"

# ---- 1. nested folder cleanup ----
Line
INFO "Checking for nested seed folder..."
$nested = Get-ChildItem -Directory -Filter "vakilay-project-seed*" -ErrorAction SilentlyContinue
if ($nested) {
  foreach ($n in $nested) {
    WARN "Nested folder found: $($n.Name)"
    INFO "Moving its contents one level up..."
    robocopy "$($n.FullName)" "." /E /MOVE /NFL /NDL /NJH /NJS /NC /NS | Out-Null
    Remove-Item $n.FullName -Recurse -Force -ErrorAction SilentlyContinue
    OK "Merged and removed: $($n.Name)"
  }
} else {
  OK "No nested folder - structure is correct"
}

# ---- 2. verify key files ----
Line
INFO "Verifying project files..."
$srcCount = (Get-ChildItem .\src -Recurse -File -Include *.ts,*.tsx -ErrorAction SilentlyContinue | Measure-Object).Count
OK "src files: $srcCount  (expected ~343)"
if ($srcCount -lt 300) { BAD "Too few src files - project incomplete"; exit 1 }

if (Test-Path ".\prisma\schema.prisma") { OK "prisma\schema.prisma OK" } else { BAD "prisma schema missing"; exit 1 }
if (Test-Path ".\db\vakilay.db")        { OK "db\vakilay.db OK" }        else { WARN "db\vakilay.db missing (site needs it later)" }
if (Test-Path ".\public\vakilay-lessons") { OK "public lessons OK" }     else { WARN "lessons folder missing" }

# ---- 3. patch-file safety check ----
Line
INFO "Safety check: no v167 patch files in public..."
$bad = Get-ChildItem .\public -File -ErrorAction SilentlyContinue | Where-Object {
  $_.Name -match '^(vk-|vakilay-(card-motion|edge|reference|polish|premium|fix-v166|light-fix|palette|headings|ui-refine))'
}
if ($bad) {
  BAD "Patch files found in public/ :"
  $bad | ForEach-Object { Write-Host "     - $($_.Name)" -ForegroundColor Red }
  exit 1
}
OK "public/ is clean (no patch files)"

# ---- 4. git identity ----
Line
INFO "Git identity..."
$gname = git config --global user.name 2>$null
$gmail = git config --global user.email 2>$null
if (-not $gname) { git config --global user.name "Mahan Sobhani"; $gname = "Mahan Sobhani" }
if (-not $gmail) { git config --global user.email "mahan676789@gmail.com"; $gmail = "mahan676789@gmail.com" }
OK "name  = $gname"
OK "email = $gmail"

# ---- 5. rebuild git ----
Line
INFO "Rebuilding git history (old .git removed)..."
if (Test-Path ".\.git") { Remove-Item ".\.git" -Recurse -Force; OK "old .git removed" }

git init -q
git config core.autocrlf true
git add .
OK "files staged"

$count = (git diff --cached --name-only | Measure-Object).Count
OK "staged files: $count"

# final secret check
$secrets = git diff --cached --name-only | Where-Object { $_ -match '(^|/)\.env$' -or $_ -match 'vakilay\.db$' -or $_ -match '^reference/' }
if ($secrets) {
  BAD "These must NOT be committed:"
  $secrets | ForEach-Object { Write-Host "     - $_" -ForegroundColor Red }
  Write-Host "  .gitignore may be missing. Send this list to your assistant." -ForegroundColor Yellow
  exit 1
}
OK "no .env / db / reference in staging"

git commit -q -m "chore: baseline v31 source + v167 assets (clean, no patches)"
if ($LASTEXITCODE -ne 0) { BAD "commit failed"; exit 1 }
$hash = (git rev-parse --short HEAD)
OK "commit created: $hash"

git branch -M main
OK "branch: main"

git remote remove origin 2>$null
git remote add origin $REPO
OK "remote: $REPO"

# ---- 6. push ----
Line
Write-Host ""
Write-Host "  PUSHING NOW  (~35 MB)" -ForegroundColor Yellow
Write-Host "  A browser window may open -> click Authorize." -ForegroundColor Yellow
Write-Host "  Speed 1Mbps = ~5 min | 5Mbps = ~1 min" -ForegroundColor DarkGray
Write-Host ""

git push -u origin main
$exit = $LASTEXITCODE

Write-Host ""
if ($exit -eq 0) {
  Write-Host "==================================================" -ForegroundColor Green
  Write-Host "   SUCCESS  --  PUSHED TO GITHUB" -ForegroundColor Green
  Write-Host "==================================================" -ForegroundColor Green
  Write-Host ""
  Write-Host "Open in browser:" -ForegroundColor Cyan
  Write-Host "  https://github.com/mahan676789-tech/vakilay-app" -ForegroundColor Cyan
} else {
  Write-Host "==================================================" -ForegroundColor Red
  Write-Host "   PUSH FAILED  (see messages above)" -ForegroundColor Red
  Write-Host "==================================================" -ForegroundColor Red
  Write-Host ""
  Write-Host "Try ONE of these, in this order:" -ForegroundColor Yellow
  Write-Host ""
  Write-Host "  A) Repository already has a README (most common):" -ForegroundColor White
  Write-Host "     git push -u origin main --force" -ForegroundColor Cyan
  Write-Host ""
  Write-Host "  B) Socket / permission error:" -ForegroundColor White
  Write-Host "     - Close VS Code, reopen as Administrator" -ForegroundColor Gray
  Write-Host "     - Temporarily disable antivirus (5 min)" -ForegroundColor Gray
  Write-Host "     - Turn VPN off (or on if it was off)" -ForegroundColor Gray
  Write-Host "     - git config --global http.version HTTP/1.1" -ForegroundColor Cyan
  Write-Host ""
  Write-Host "  C) Authentication keeps failing:" -ForegroundColor White
  Write-Host "     - Install GitHub Desktop: https://desktop.github.com" -ForegroundColor Gray
  Write-Host "     - File > Add local repository > D:\Vakilay\project" -ForegroundColor Gray
  Write-Host "     - Publish repository > name: vakilay-app > Keep private" -ForegroundColor Gray
}

Write-Host ""
Write-Host "=========== SEND THIS TO YOUR ASSISTANT ==========" -ForegroundColor Magenta
Write-Host ""
Write-Host "--- git log ---"
git log --oneline -3
Write-Host ""
Write-Host "--- remote ---"
git remote -v
Write-Host ""
Write-Host "--- file count ---"
(git ls-files | Measure-Object).Count
Write-Host ""
Write-Host "==================================================" -ForegroundColor Magenta
Write-Host ""
Read-Host "Press Enter to close"
