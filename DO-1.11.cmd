@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
title GAM 1.11 - Backup Delivery File

echo.
echo ============================================================
echo   GAM 1.11  -  build the delivery database backup
echo ============================================================
echo.

cd /d "%~dp0"
cd /d "..\.."

if not exist "scripts\pack-db-tables.mjs" (
  echo [X] scripts\pack-db-tables.mjs not found.
  echo     You are in: %CD%
  echo     Put this file in  D:\Vakilay\project\handoff\step-1.11
  pause
  exit /b 1
)
echo [OK] project folder: %CD%
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [X] node not found on PATH.
  pause
  exit /b 1
)
echo [i] node version:
node -v
echo.

if not exist "backups" mkdir "backups"

echo [1/2] trying inside the container (best - uses VACUUM) ...
docker inspect vakilay-dev >nul 2>nul
if errorlevel 1 goto LOCAL

docker exec vakilay-dev node scripts/pack-db-tables.mjs /app/db/vakilay.db /app/backups/vakilay.db
if errorlevel 1 goto LOCAL

echo.
echo [OK] done inside the container.
goto SHOW

:LOCAL
echo.
echo [2/2] container not usable - trying on Windows ...
echo       works only when the -wal file is empty
echo.
node scripts/pack-db-tables.mjs db/vakilay.db backups/vakilay.db
set RC=!errorlevel!
echo.
if !RC!==0 goto SHOW
if !RC!==2 (
  echo [!] The script REFUSED on purpose. This is protection, not a bug.
  echo     Read the [ERR] line above. Usual reason:
  echo       - output file already exists  then use a new name:
  echo           node scripts/pack-db-tables.mjs db/vakilay.db backups/vakilay-2.db
  echo       - pending -wal  then turn the container on and use method 1
) else (
  echo [X] failed with code !RC!
)

:SHOW
echo.
echo ============================================================
echo   RESULT CHECK
echo ============================================================
if exist "backups\vakilay.db" (
  echo [OK] backups\vakilay.db exists
  for %%A in ("backups\vakilay.db") do echo      size: %%~zA bytes
) else (
  echo [X] backups\vakilay.db was NOT created
)
if exist "backups\vakilay.db.json" (
  echo [OK] backups\vakilay.db.json exists  - row counts + hash
) else (
  echo [X] manifest .json missing
)
echo.
echo   Send back:
echo     1. a screenshot of this window
echo     2. the file  backups\vakilay.db.json
echo.
echo ============================================================
pause
