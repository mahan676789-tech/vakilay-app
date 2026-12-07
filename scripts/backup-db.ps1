# ==============================================================
#  VAKILAY -- STEP 1.3 : BACKUP the SQLite database
#  Usage (from D:\Vakilay\project):
#      powershell -ExecutionPolicy Bypass -File .\scripts\backup-db.ps1
#  Result: backups\vakilay-YYYYMMDD-HHmm.db + SHA256 printed
#  Safe: only COPIES the file. Never touches the live DB.
# ==============================================================
$ErrorActionPreference = "Stop"
$db = "db\vakilay.db"
if (-not (Test-Path $db)) { Write-Host "  [!!] $db not found. Run from D:\Vakilay\project" -ForegroundColor Red; exit 1 }
if (-not (Test-Path "backups")) { New-Item -ItemType Directory -Path backups | Out-Null }
$stamp = (Get-Date).ToString("yyyyMMdd-HHmm")
$out = "backups\vakilay-$stamp.db"
Copy-Item $db $out -Force
$h = (Get-FileHash $out -Algorithm SHA256).Hash.ToLower()
$size = [math]::Round((Get-Item $out).Length/1MB,1)
Write-Host ""
Write-Host "  [OK] backup created: $out  ($size MB)" -ForegroundColor Green
Write-Host "  SHA256: $h" -ForegroundColor Cyan
Write-Host ""
