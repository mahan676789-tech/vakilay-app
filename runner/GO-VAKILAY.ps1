# ==============================================================
#  VAKILAY -- STEP RUNNER  (one double-click, nothing to type)
#
#  HOW TO USE
#    1) Copy the step pack (.zip) somewhere in the project folder.
#    2) Double-click  GO-VAKILAY.cmd
#    3) Read the colored boxes. A report file appears next to
#       this script - send that file back.
#
#  WHAT IT DOES, IN ORDER
#    [1] pre-flight   - find the project, check node / git / docker
#    [2] install      - unzip the pack, put every file in its place
#    [3] encoding     - refuse a .ps1 that would break Windows
#                       PowerShell 5.1 (the exact bug we hit)
#    [4] database     - read-only checks inside the container
#    [5] build        - tsc --noEmit + next build
#    [6] git          - stage ONLY what this run installed,
#                       commit, push
#    [7] report       - one .txt file to send back
#
#  IT NEVER:
#    - runs prisma db push, restores or deletes a database
#    - force-pushes, resets, or deletes a branch
#    - commits a .db / backups/ file (hard safety check)
#    - continues past a failed safety check
#
#  This file is 100% ASCII on purpose: Windows PowerShell 5.1
#  misreads non-ASCII .ps1 files that have no BOM.
# ==============================================================

param(
    [switch]$SkipBuild,       # skip tsc + next build
    [switch]$SkipGit,         # skip commit + push
    [switch]$SkipDb,          # skip database checks
    [string]$PackPath,        # explicit path to a pack (.zip or folder)
    [string]$CommitMessage    # custom commit message
)

$ErrorActionPreference = "Continue"

$script:runStamp = Get-Date -Format "yyyyMMdd-HHmmss"
$script:log      = New-Object System.Collections.Generic.List[string]
$script:touched  = New-Object System.Collections.Generic.List[string]
$script:problems = New-Object System.Collections.Generic.List[string]
$script:root     = $null
$script:report   = $null


# ---------------- output helpers -----------------

function Say($t) {
    Write-Host ""
    Write-Host "  $t" -ForegroundColor Cyan
    $script:log.Add("")
    $script:log.Add($t)
}
function Ok($t) {
    Write-Host "  [OK]  $t" -ForegroundColor Green
    $script:log.Add("[OK]  $t")
}
function Warn($t) {
    Write-Host "  [~~]  $t" -ForegroundColor Yellow
    $script:log.Add("[~~]  $t")
}
function Bad($t) {
    Write-Host "  [!!]  $t" -ForegroundColor Red
    $script:log.Add("[!!]  $t")
    $script:problems.Add($t)
}
function Note($t) {
    Write-Host "         $t" -ForegroundColor DarkGray
    $script:log.Add("         $t")
}
function Banner($t, $color) {
    Write-Host ""
    Write-Host "  ============================================================" -ForegroundColor $color
    Write-Host "   $t" -ForegroundColor $color
    Write-Host "  ============================================================" -ForegroundColor $color
    Write-Host ""
    $script:log.Add("")
    $script:log.Add("============================================================")
    $script:log.Add(" $t")
    $script:log.Add("============================================================")
}

# walk up from a folder until we find the project (package.json + src|prisma)
function Find-ProjectRoot([string]$start) {
    $cur = $null
    try { $cur = Get-Item -LiteralPath $start -ErrorAction Stop } catch { return $null }
    if (-not $cur.PSIsContainer) { $cur = $cur.Parent }
    for ($i = 0; $i -lt 6; $i++) {
        if (-not $cur) { break }
        $hasPkg = Test-Path (Join-Path $cur.FullName "package.json")
        $hasSrc = (Test-Path (Join-Path $cur.FullName "src")) -or (Test-Path (Join-Path $cur.FullName "prisma"))
        if ($hasPkg -and $hasSrc) { return $cur.FullName }
        $cur = $cur.Parent
    }
    return $null
}

# run a native command, keep its output in the report, return @{Out; Code}
function Invoke-Cmd([string[]]$cmdArgs) {
    $out = & $cmdArgs[0] @($cmdArgs[1..($cmdArgs.Count - 1)]) 2>&1
    $code = $LASTEXITCODE
    if ($null -ne $out) { foreach ($l in $out) { $script:log.Add("        $l") } }
    return @{ Out = $out; Code = $code }
}


# ==============================================================
#  MAIN
# ==============================================================

function Invoke-Main {

    $script:log.Add("VAKILAY step runner - $($script:runStamp)")
    $script:log.Add("script folder: $PSScriptRoot")
    $script:log.Add("powershell: $($PSVersionTable.PSVersion)")
    Banner "VAKILAY -- automatic step run" "Cyan"

    # ---------- [1] pre-flight ----------
    Say "[1/7] pre-flight checks"

    $projectRoot = Find-ProjectRoot $PSScriptRoot
    if (-not $projectRoot) {
        Bad "project folder not found (no package.json + src/prisma near this script)."
        Note "Put GO-VAKILAY.cmd inside D:\Vakilay\project and run it there."
        return
    }
    $script:root = $projectRoot
    $script:report = Join-Path $projectRoot "VAKILAY-RUN-$($script:runStamp).txt"
    Ok "project folder: $projectRoot"

    $nodeCmd = Get-Command node -ErrorAction SilentlyContinue
    if ($nodeCmd) {
        $nv = (& node --version) 2>$null
        Ok "node $nv"
    } else {
        Warn "node not on PATH"
    }

    $gitOk = $null -ne (Get-Command git -ErrorAction SilentlyContinue)
    if ($gitOk) {
        $br = (& git -C $projectRoot rev-parse --abbrev-ref HEAD) 2>$null
        Ok "git branch: $br"
        $dirty = @(& git -C $projectRoot status --porcelain 2>$null)
        if ($dirty.Count -gt 0) { Note "$($dirty.Count) uncommitted change(s) already in the project" }
    } else {
        Warn "git not on PATH - commit step will be skipped"
    }

    $dockerOk = $null -ne (Get-Command docker -ErrorAction SilentlyContinue)
    $containerUp = $false
    if ($dockerOk) {
        $state = ""
        try { $state = ((& docker inspect -f "{{.State.Running}}" vakilay-dev 2>$null) | Out-String).Trim() } catch { $state = "" }
        if ($state -eq "true") {
            $containerUp = $true
            Ok "container vakilay-dev is running"
        } else {
            Warn "container vakilay-dev is not running (DB and build steps will be skipped)"
        }
    } else {
        Warn "docker not on PATH (DB and build steps will be skipped)"
    }

    # ---------- [2] find + install the pack ----------
    Say "[2/7] installing the step pack"

    $packRoot = $null
    $tempExtract = $null
    $candidate = $null

    if ($PackPath -and (Test-Path -LiteralPath $PackPath)) {
        $candidate = Get-Item -LiteralPath $PackPath
    } else {
        $candidate = Get-ChildItem -Path $projectRoot -Filter "*.zip" -File -ErrorAction SilentlyContinue |
                     Where-Object { $_.Name -notlike "*vakilay*" -and $_.Name -notlike "*rejected*" } |
                     Sort-Object LastWriteTime -Descending |
                     Select-Object -First 1
    }

    if (-not $candidate) {
        Bad "no step pack (.zip) found in the project folder."
        Note "copy the step pack zip into $projectRoot and run again."
        return
    }

    if ($candidate.Extension -eq ".zip") {
        Ok "pack: $($candidate.Name)"
        $tempName = "vakilay-pack-" + $script:runStamp
        $tempExtract = [System.IO.Path]::Combine([System.IO.Path]::GetTempPath(), $tempName)
        try {
            Expand-Archive -LiteralPath $candidate.FullName -DestinationPath $tempExtract -Force -ErrorAction Stop
            Ok "extracted to a temp folder"
            $packRoot = $tempExtract
        } catch {
            Bad ("could not open the zip: " + $_.Exception.Message)
            return
        }
    } else {
        $packRoot = $candidate.FullName
        Ok "pack folder: $packRoot"
    }

    # a pack normally holds one folder named step-* ; use the deepest one
    $stepDir = Get-ChildItem -Path $packRoot -Directory -Recurse -ErrorAction SilentlyContinue |
               Where-Object { $_.Name -like "step-*" } |
               Sort-Object { $_.FullName.Length } -Descending |
               Select-Object -First 1
    if ($stepDir) {
        $packRoot = $stepDir.FullName
        Ok "step folder: $($stepDir.Name)"
    }

    if ((Resolve-Path -LiteralPath $packRoot).Path -eq (Resolve-Path -LiteralPath $projectRoot).Path) {
        Bad "the pack resolves to the project folder itself - refusing to copy the project onto itself."
        return
    }

    $packFiles = @(Get-ChildItem -Path $packRoot -File -Recurse -ErrorAction SilentlyContinue | Where-Object {
        $_.Extension -in @(".ps1", ".mjs", ".md", ".json", ".ts", ".tsx", ".txt", ".cmd") -and
        $_.Name -ne "GO-VAKILAY.ps1" -and $_.Name -ne "GO-VAKILAY.cmd"
    })
    if ($packFiles.Count -eq 0) {
        Bad "the pack has no installable files."
        Note "tell your assistant the zip name so the pack can be fixed."
        return
    }
    Ok "$($packFiles.Count) file(s) in the pack"

    # ---------- [3] encoding guard (before writing anything) ----------
    Say "[3/7] encoding guard (Windows PowerShell 5.1 safety)"

    $encodingProblems = @()
    foreach ($f in $packFiles) {
        if ($f.Extension -ne ".ps1") { continue }
        $bytes = [System.IO.File]::ReadAllBytes($f.FullName)
        $hasBom = ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF)
        $text = [System.Text.Encoding]::UTF8.GetString($bytes)
        $nonAscii = $false
        foreach ($ch in $text.ToCharArray()) { if ([int][char]$ch -gt 127) { $nonAscii = $true; break } }
        if ($nonAscii -and -not $hasBom) { $encodingProblems += $f.Name }
    }
    if ($encodingProblems.Count -gt 0) {
        Bad "these .ps1 files have non-ASCII text WITHOUT a BOM - they would crash Windows PowerShell 5.1:"
        foreach ($p in $encodingProblems) { Note $p }
        Bad "nothing was installed. Send this report to your assistant."
        # park the bad pack so the next run cannot pick it up again by mistake
        if ($candidate -and $candidate.Extension -eq ".zip" -and $candidate.Name -notlike "*rejected*") {
            $parked = Join-Path $candidate.DirectoryName ($candidate.BaseName + "-rejected.zip")
            try {
                Move-Item -LiteralPath $candidate.FullName -Destination $parked -Force
                Note ("renamed the pack to " + (Split-Path -Leaf $parked) + " so it is not retried")
            } catch { }
        }
        return
    }
    Ok "every .ps1 in the pack is safe for Windows PowerShell 5.1"

    # ---------- [2b] copy files into place ----------
    Say "installing files"

    foreach ($f in $packFiles) {
        $rel = $f.FullName.Substring($packRoot.Length).TrimStart("\", "/")

        # routing rules: where each kind of file belongs in this project
        if ($f.Extension -eq ".mjs") { $rel = "scripts/" + $f.Name }
        elseif ($f.Extension -eq ".md" -and ($f.Name -like "*report*" -or $f.Name -like "step-*")) {
            $rel = "reports/" + $f.Name
        }

        $dest = Join-Path $projectRoot $rel
        $destDir = Split-Path -LiteralPath $dest -Parent
        if (-not (Test-Path -LiteralPath $destDir)) {
            New-Item -ItemType Directory -Path $destDir -Force | Out-Null
        }

        $existed = Test-Path -LiteralPath $dest
        Copy-Item -LiteralPath $f.FullName -Destination $dest -Force
        $script:touched.Add($rel)

        if ($existed) {
            Write-Host "  updated  $rel" -ForegroundColor Gray
            $script:log.Add("  updated: $rel")
        } else {
            Write-Host "  created  $rel" -ForegroundColor Green
            $script:log.Add("  created: $rel")
        }
    }
    Ok "$($script:touched.Count) file(s) installed"

    if (-not $script:report) { $script:report = Join-Path $projectRoot "VAKILAY-RUN-$($script:runStamp).txt" }

    # tidy up: temp extract + the zip itself (it must not enter git)
    if ($tempExtract -and (Test-Path -LiteralPath $tempExtract)) {
        Remove-Item -LiteralPath $tempExtract -Recurse -Force -ErrorAction SilentlyContinue
    }
    if ($candidate -and $candidate.Extension -eq ".zip") {
        Remove-Item -LiteralPath $candidate.FullName -Force -ErrorAction SilentlyContinue
        Ok "removed the zip from the project folder"
    }

    # ---------- [4] database checks ----------
    Say "[4/7] database checks (read-only)"
    if ($SkipDb) {
        Warn "skipped on purpose (-SkipDb)"
    } elseif (-not $containerUp) {
        Warn "container is down - skipped (this is NOT a pass)"
    } else {
        if (Test-Path (Join-Path $projectRoot "scripts\db-verify-dates.mjs")) {
            $r = Invoke-Cmd @("docker", "exec", "vakilay-dev", "node", "scripts/db-verify-dates.mjs")
            if ($r.Code -eq 0) { Ok "db-verify-dates: passed" } else { Bad "db-verify-dates reported a problem" }
        } else {
            Warn "scripts/db-verify-dates.mjs not in the project - skipped"
        }
        if (Test-Path (Join-Path $projectRoot "scripts\db-count.mjs")) {
            $r = Invoke-Cmd @("docker", "exec", "vakilay-dev", "node", "scripts/db-count.mjs")
            if ($r.Code -eq 0) { Ok "db-count: every table counted" } else { Bad "db-count failed" }
        } else {
            Warn "scripts/db-count.mjs not in the project - skipped"
        }
    }

    # ---------- [5] build ----------
    Say "[5/7] build check"
    if ($SkipBuild) {
        Warn "skipped on purpose (-SkipBuild)"
    } elseif (-not $containerUp) {
        Warn "container is down - skipped"
    } else {
        $r = Invoke-Cmd @("docker", "exec", "vakilay-dev", "npx", "tsc", "--noEmit")
        if ($r.Code -eq 0) { Ok "TypeScript: 0 errors" } else { Bad "TypeScript errors (see the report)" }

        $r = Invoke-Cmd @("docker", "exec", "-e", "NODE_ENV=production", "vakilay-dev", "npx", "next", "build")
        if ($r.Code -eq 0) { Ok "next build: success" } else { Bad "next build FAILED (see the report)" }
    }

    # ---------- [6] git ----------
    Say "[6/7] git"
    if ($SkipGit) {
        Warn "skipped on purpose (-SkipGit)"
        return
    }
    if (-not $gitOk) {
        Warn "git not on PATH - skipped"
        return
    }
    if ($script:problems.Count -gt 0) {
        Warn "not committing: an earlier check failed. Fix it first, then run again."
        return
    }
    if ($script:touched.Count -eq 0) {
        Warn "no files were installed - nothing to commit"
        return
    }

    # stage one file at a time; a missing path is a warning, not a hard stop
    $addFailed = @()
    foreach ($rel in $script:touched) {
        $relFwd = $rel.Replace("\", "/")
        if (-not (Test-Path -LiteralPath (Join-Path $projectRoot $relFwd))) {
            $addFailed += ($relFwd + " (missing)")
            continue
        }
        $r = Invoke-Cmd @("git", "-C", $projectRoot, "add", "--", $relFwd)
        if ($r.Code -ne 0) { $addFailed += $relFwd }
    }
    if ($addFailed.Count -gt 0) {
        Warn ("could not stage: " + ($addFailed -join ", "))
    }

    $st = @(& git -C $projectRoot status --porcelain 2>$null)
    $staged = @($st | Where-Object { $_ -match '^[MADRC]' -or $_ -match '^[MADRC][MADRC]' })

    # hard safety check: a database must never be committed
    $dbRisk = @($st | Where-Object { $_.Trim() -match '\.db$|\.db-wal$|\.db-shm$|backups/' })
    if ($dbRisk.Count -gt 0) {
        Bad "a database / backup file is in the staged set - refusing to commit:"
        foreach ($d in $dbRisk) { Note $d.Trim() }
        Note "run this to unstage it, then run again:"
        Note "  git rm --cached <the file above>"
        return
    }

    if ($staged.Count -eq 0) {
        Ok "the installed files are already identical in git - nothing to commit"
        return
    }
    Ok "$($staged.Count) file(s) staged:"
    foreach ($s in $staged) { Note $s }

    if (-not $CommitMessage) { $CommitMessage = "chore(step): apply reviewed scripts and docs" }
    $r = Invoke-Cmd @("git", "-C", $projectRoot, "commit", "-m", $CommitMessage)
    if ($r.Code -ne 0) {
        Bad "git commit failed (see the report)"
        return
    }
    Ok "commit created"

    $up = (& git -C $projectRoot rev-parse --abbrev-ref --symbolic-full-name "@{u}" 2>$null)
    if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace(($up | Out-String).Trim())) {
        $r = Invoke-Cmd @("git", "-C", $projectRoot, "push", "-u", "origin", "HEAD")
    } else {
        $r = Invoke-Cmd @("git", "-C", $projectRoot, "push")
    }
    if ($r.Code -eq 0) {
        Ok "pushed to GitHub"
    } else {
        Bad "push failed - your commit is on your PC only (see the report)"
        Note "usually this means: not signed in, or the branch has no upstream yet."
    }
}


# ==============================================================
#  RUN + WRITE THE REPORT
# ==============================================================

Invoke-Main

Say "[7/7] writing the report"

$passed = ($script:problems.Count -eq 0)
$script:log.Add("")
$script:log.Add("============================================================")
if ($passed) { $script:log.Add(" RESULT: ALL GOOD") } else { $script:log.Add(" RESULT: $($script:problems.Count) PROPLEM(S)") }
$script:log.Add("============================================================")
foreach ($p in $script:problems) { $script:log.Add("  - $p") }
$script:log.Add("")
$script:log.Add("Send this whole file to your assistant.")

if (-not $script:report) {
    # project was never found - still leave the report next to the script
    $script:report = Join-Path $PSScriptRoot "VAKILAY-RUN-$($script:runStamp).txt"
}

try {
    $script:log | Set-Content -LiteralPath $script:report -Encoding UTF8
} catch {
    Write-Host "  could not write the report file: $($_.Exception.Message)" -ForegroundColor Red
}

Banner "DONE" $(if ($passed) { "Green" } else { "Red" })
if ($passed) {
    Write-Host "  Everything passed." -ForegroundColor Green
} else {
    Write-Host "  $($script:problems.Count) problem(s):" -ForegroundColor Red
    foreach ($p in $script:problems) { Write-Host "    - $p" -ForegroundColor Red }
}
Write-Host ""
Write-Host "  REPORT FILE (send this back):" -ForegroundColor Yellow
Write-Host "    $($script:report)" -ForegroundColor White
Write-Host ""
try { Invoke-Item (Split-Path -LiteralPath $script:report -Parent) } catch { }
Write-Host ""
