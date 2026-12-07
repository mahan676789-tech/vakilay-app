# ==================================================================
#  VAKILAY  --  STEP 0.10-F :  SECURITY BASELINE (record only)
#  Two READ-ONLY checks. Changes nothing. Writes reports\security-baseline.md
#  Run from D:\Vakilay\project  with the site running on :3000.
#      powershell -ExecutionPolicy Bypass -File .\security-probe.ps1
# ==================================================================
$ErrorActionPreference = "Continue"
$base = "http://localhost:3000"

function Say($t,$c="Cyan"){ Write-Host $t -ForegroundColor $c }
Say "" ; Say "  VAKILAY -- STEP 0.10-F : security baseline (record only)" ; Say ""

# --- site up? ---
try { Invoke-WebRequest -Uri "$base/" -UseBasicParsing -TimeoutSec 8 | Out-Null }
catch { Say "  [!!] site not reachable at $base - start it first (run-dev.ps1)" "Red"; exit 1 }

function Probe($path) {
  try {
    $r = Invoke-WebRequest -Uri ($base + $path) -UseBasicParsing -TimeoutSec 15 -MaximumRedirection 0 -ErrorAction Stop
    return [int]$r.StatusCode
  } catch {
    if ($_.Exception.Response) { try { return [int]$_.Exception.Response.StatusCode } catch { return "ERR" } }
    return "ERR"
  }
}

$s1 = Probe "/api/admin/backup"
$s2 = Probe "/api/admin/users-list"

Say ("  S1  GET /api/admin/backup (no cookie)     -> {0}   [expected 401/403]" -f $s1)
Say ("  S2  GET /api/admin/users-list (no cookie) -> {0}   [expected 401/403]" -f $s2)
Say ""

$md  = "# Security baseline (Step 0.10-F)`r`n`r`n"
$md += "> Record only. No changes. Run on local site (:3000).`r`n`r`n"
$md += "| # | Scenario | Code | Expected | Verdict |`r`n|---|---|---|---|---|`r`n"
# cubic review fix: only 401/403 are OK. Anything else (404/500/302/ERR) is
# "unexpected" - a missing route must never look like a passing security check.
function Verdict($code) {
    if ("$code" -eq "200") { return "LEAK - default user active" }
    if ("$code" -eq "401" -or "$code" -eq "403") { return "OK (blocked)" }
    if ("$code" -eq "ERR")  { return "UNEXPECTED - site not answering" }
    return "UNEXPECTED ($code) - inspect manually"
}
$v1 = Verdict $s1
$v2 = Verdict $s2
$md += ("| S1 | GET /api/admin/backup - no cookie | {0} | 401/403 | {1} |`r`n" -f $s1, $v1)
$md += ("| S2 | GET /api/admin/users-list - no cookie | {0} | 401/403 | {1} |`r`n" -f $s2, $v2)

if (-not (Test-Path "reports")) { New-Item -ItemType Directory -Path reports | Out-Null }
$md | Set-Content -Encoding UTF8 "reports\security-baseline.md"

Say "  [OK] written: reports\security-baseline.md" "Green"
Say "  Send that file (2 rows) to your assistant." "Yellow"
Say ""
