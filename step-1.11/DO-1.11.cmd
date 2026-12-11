@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
title GAM 1.11 - Backup Delivery File

echo.
echo ============================================================
echo   GAM 1.11  -  build the delivery database backup
echo ============================================================
echo.

echo [i] launched from: %~dp0
echo.

REM ---- find the project folder automatically ----
set "PROJECT="

REM 0) the known location first (fastest, covers the D:\ case)
if exist "D:\Vakilay\project\scripts\pack-db-tables.mjs" set PROJECT=D:\Vakilay\project
if defined PROJECT goto GOT

REM 1) then walk UP from wherever this file sits
set "P=%~dp0"
set "N=0"

:SEEK
if not defined PROJECT if exist "%P%scripts\pack-db-tables.mjs" set "PROJECT=%P%"
if defined PROJECT goto GOT
set /a N+=1
if %N% GEQ 8 goto NOTFOUND
set "P=%P%.."
goto SEEK

:GOT
cd /d "%PROJECT%"
echo [OK] project found: %CD%
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [X] node is not on PATH
  pause
  exit /b 1
)
echo [i] node:
node -v
echo.

if not exist "backups" mkdir "backups"

echo [1/2] trying inside the container first (best - uses VACUUM) ...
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
echo       (works only when the -wal file is empty)
echo.
node scripts/pack-db-tables.mjs db/vakilay.db backups/vakilay.db
set RC=!errorlevel!
echo.
if !RC!==0 goto SHOW
if !RC!==2 (
  echo [!] The script REFUSED on purpose. That is protection, not a bug.
  echo     Read the [ERR] line above. Usual reasons:
  echo       - the output file already exists  then use a new name:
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
exit /b 0

:NOTFOUND
echo [X] Could not find the project folder.
echo.
echo     Looked in:
echo       %~dp0   and up to 8 folders above it
echo       D:\Vakilay\project\scripts\pack-db-tables.mjs
echo.
echo     What to do:
echo       Move this whole folder  "step-1.11"  into:
echo           D:\Vakilay\project\handoff\
echo       and run DO-1.11.cmd again from there.
echo.
echo     If your project is somewhere else, open PowerShell in it and run:
echo           node scripts/pack-db-tables.mjs db/vakilay.db backups/vakilay.db
echo.
pause
exit /b 1
