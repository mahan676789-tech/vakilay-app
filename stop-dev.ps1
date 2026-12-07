# ==============================================================
#  Vakilay  --  stop the local site
#  Run from  D:\Vakilay\project :
#      powershell -ExecutionPolicy Bypass -File .\stop-dev.ps1
#  Safe: the database db\vakilay.db lives on Windows and is never touched.
# ==============================================================
Write-Host ""
Write-Host "  Stopping Vakilay..." -ForegroundColor Cyan
docker compose -f docker-compose.dev.yml down
if ($LASTEXITCODE -eq 0) {
    Write-Host "  [OK] stopped. Your database is untouched." -ForegroundColor Green
} else {
    Write-Host "  [!!] 'docker compose down' returned an error (see above)." -ForegroundColor Red
    exit 1   # cubic review fix: propagate the failure to the caller
}
Write-Host ""
