# ==================================================================
#  VAKILAY  --  STEP 0.10 :  BASELINE CRAWL  (read-only)
#  Saves a snapshot table of every public route + API of the site.
#
#  HOW TO USE (2 steps):
#   1) Save this file as  D:\Vakilay\project\crawl.ps1
#   2) In PowerShell (inside D:\Vakilay\project) run:
#        powershell -ExecutionPolicy Bypass -File .\crawl.ps1
#
#  It sends ONLY GET requests to http://localhost:3000
#  It changes NOTHING (no code, no database, no settings).
#  Output: reports\baseline-crawl.md  +  reports\baseline-crawl.csv
# ==================================================================

$ErrorActionPreference = "Continue"
$base = "http://localhost:3000"

Write-Host ""
Write-Host "  VAKILAY -- STEP 0.10 : baseline crawl (read-only)" -ForegroundColor Cyan
Write-Host ""

# --- 0) is the site up? ---
$alive = $false
try {
    $r0 = Invoke-WebRequest -Uri ($base + "/") -UseBasicParsing -TimeoutSec 10 -ErrorAction Stop
    $alive = $true
} catch { $alive = $false }

if (-not $alive) {
    Write-Host "  [!!] http://localhost:3000 is not answering." -ForegroundColor Red
    Write-Host "       Start the site first:  powershell -ExecutionPolicy Bypass -File .\run-dev.ps1" -ForegroundColor Yellow
    exit 1
}
Write-Host "  [OK] site is up. Probing routes..." -ForegroundColor Green
Write-Host ""

# --- 1) route lists ---
$pages = @(
    "/", "/admin", "/admin/dashboard", "/admin/users", "/admin/backup",
    "/admin/reports", "/admin/lessons", "/admin/questions", "/admin/media-assets",
    "/admin/settings", "/admin/import", "/admin/quick-import", "/admin/logs",
    "/admin/theme", "/admin/preview"
)

$api = @(
    "/api",
    "/api/about", "/api/achievements", "/api/activities", "/api/announcements",
    # NOTE (cubic review fix): /api/dashboard is intentionally NOT probed.
    # Its GET calls getTodayView() -> adaptGoalPlan(), which can MOVE / ADD /
    # REBUILD the default user's study-plan items. A "read-only" baseline must
    # not rewrite a user's schedule, so this route is excluded on purpose.
    "/api/leaderboard", "/api/lessons/list", "/api/past-exams",
    "/api/practice/modes", "/api/progress", "/api/subjects", "/api/subjects/civil",
    "/api/sync/status", "/api/user/profile", "/api/analytics/dashboard",
    "/api/admin/about", "/api/admin/backup", "/api/admin/dashboard", "/api/admin/logs",
    "/api/admin/reports", "/api/admin/users-list", "/api/admin/export",
    "/api/admin/media-assets", "/api/admin/settings", "/api/admin/theme",
    "/api/admin/subjects", "/api/auth/guest", "/api/auth/login"
)

$rows = @()
$csv  = @("kind,url,code,ms")

function Probe($path, $kind) {
    $t0 = Get-Date
    $code = "ERR"
    try {
        $r = Invoke-WebRequest -Uri ($base + $path) -UseBasicParsing -TimeoutSec 15 -MaximumRedirection 0 -ErrorAction Stop
        $code = [int]$r.StatusCode
    } catch {
        if ($_.Exception.Response) {
            try { $code = [int]$_.Exception.Response.StatusCode } catch { $code = "ERR" }
        } else {
            $code = "ERR"
        }
    }
    $ms = [int](((Get-Date) - $t0).TotalMilliseconds)
    $script:rows += ("| {0} | {1} | {2} | {3} |" -f $kind, $path, $code, $ms)
    $script:csv  += ("{0},{1},{2},{3}" -f $kind, $path, $code, $ms)
    Write-Host ("   [{0}] {1}   ({2} ms)" -f $code, $path, $ms)
}

foreach ($p in $pages) { Probe $p "page" }
foreach ($a in $api)   { Probe $a "api" }

# --- 2) summary ---
$c200 = ($rows | Where-Object { $_ -match "\| 200 \|" }).Count
$c30x = ($rows | Where-Object { $_ -match "\| 30[0-9] \|" }).Count
$c400 = ($rows | Where-Object { $_ -match "\| 400 \|" }).Count
$c404 = ($rows | Where-Object { $_ -match "\| 404 \|" }).Count
$c405 = ($rows | Where-Object { $_ -match "\| 405 \|" }).Count
$c401 = ($rows | Where-Object { $_ -match "\| 40(1|3) \|" }).Count
$c500 = ($rows | Where-Object { $_ -match "\| 500 \|" }).Count
$cERR = ($rows | Where-Object { $_ -match "\| ERR \|" }).Count
# cubic round 2 (P2): the old check was tautological - $cOther was the residual,
# so "counted == total" was ALWAYS true even if a regex missed rows (or two
# buckets matched the same row). Now "other" is counted DIRECTLY, row by row,
# and the check sums the buckets (overlaps then show up as counted > total).
# A row is "classified" only if it matched a SPECIFIC bucket below. Anything
# else (e.g. 418, 301, 502) is counted as unclassified - so a mismatch between
# classified+unclassified and the row count is a real, visible alarm.
function RowStatus($line) {
    if ($line -match "\|\s*(\d{3}|ERR)\s*\|") { return $Matches[1] }
    return "?"
}
$cOther = @($rows | Where-Object {
    $st = RowStatus $_
    ($st -eq "?") -or ($st -ne "200" -and $st -ne "ERR" -and
    [int]$st -ne 400 -and [int]$st -ne 404 -and [int]$st -ne 405 -and [int]$st -ne 500 -and
    [int]$st -notin 401,403 -and -not ($st -match "^30[0-9]$"))
}).Count
$cCounted = $c200 + $c30x + $c400 + $c401 + $c404 + $c405 + $c500 + $cERR

$stamp = (Get-Date).ToString("yyyy-MM-dd HH:mm")

$md  = "# Baseline Crawl (Step 0.10)`r`n`r`n"
$md += ("- Date: {0}`r`n" -f $stamp)
$md += ("- Base: {0}`r`n" -f $base)
$md += ("- Total routes: {0}`r`n" -f $rows.Count)
$md += ("- 200: {0} | 30x: {1} | 400: {2} | 401/403: {3} | 404: {4} | 405: {5} | 500: {6} | ERR: {7} | other: {8}`r`n" -f $c200, $c30x, $c400, $c401, $c404, $c405, $c500, $cERR, $cOther)
$md += ("- Check: {0} classified + {1} unclassified = {2} rows (must equal {3}; a mismatch means overlapping or missing buckets)`r`n" -f $cCounted, $cOther, ($cCounted + $cOther), $rows.Count)
$md += ("- Verdict: {0}`r`n`r`n" -f $(if (($cCounted + $cOther) -eq $rows.Count) { "consistent" } else { "INCONSISTENT - inspect the table" }))
$md += "> This is the zero-point snapshot. Every future improvement is compared with it.`r`n`r`n"
$md += "| Kind | Route | Code | ms |`r`n|---|---|---|---|`r`n"
$md += ($rows -join "`r`n")

if (-not (Test-Path "reports")) { New-Item -ItemType Directory -Path "reports" | Out-Null }
$md  | Set-Content -Encoding UTF8 "reports\baseline-crawl.md"
$csv | Set-Content -Encoding UTF8 "reports\baseline-crawl.csv"

Write-Host ""
Write-Host "  --------------------------------------------------" -ForegroundColor DarkGray
Write-Host ("   TOTAL {0} routes  |  200:{1}  30x:{2}  400:{3}  401/403:{4}  404:{5}  405:{6}  500:{7}  ERR:{8}" -f $rows.Count, $c200, $c30x, $c400, $c401, $c404, $c405, $c500, $cERR) -ForegroundColor Cyan
Write-Host "  --------------------------------------------------" -ForegroundColor DarkGray
Write-Host ""
Write-Host "  [OK] written: reports\baseline-crawl.md" -ForegroundColor Green
Write-Host "  [OK] written: reports\baseline-crawl.csv" -ForegroundColor Green
Write-Host ""
Write-Host "  Send the TOP 8 LINES of reports\baseline-crawl.md to your assistant." -ForegroundColor Yellow
Write-Host ""
