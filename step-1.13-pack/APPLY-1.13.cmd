@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
title GAM 1.13 - apply step (difficulty badge + previous button)

echo.
echo ============================================================
echo   GAM 1.13  -  apply the step files
echo ============================================================
echo.

set "PROJECT="
if exist "D:\Vakilay\project\src\components\app\practice-player.tsx" if exist "D:\Vakilay\project\package.json" set PROJECT=D:\Vakilay\project
if defined PROJECT goto GOT
set "P=%~dp0"
set "N=0"
REM a project folder must have BOTH the target file AND package.json
REM (the pack itself also contains .tsx files, so the marker is required)
:SEEK
if exist "%P%src\components\app\practice-player.tsx" if exist "%P%package.json" set "PROJECT=%P%" & goto GOT
set /a N+=1
if %N% GEQ 8 goto NOTFOUND
set "P=%P%.."
goto SEEK

:GOT
cd /d "%PROJECT%"
echo [OK] project: %CD%
echo.

set "SRC=%~dp0src\components\app"
if not exist "%SRC%" (
  echo [X] the pack folder "src\components\app" is missing next to this file.
  pause & exit /b 1
)

echo [1/3] backing up the current files ...
if not exist "backups\step-1.13" mkdir "backups\step-1.13"
for %%F in ("%SRC%\*.tsx") do (
  if exist "src\components\app\%%~nxF" copy /y "src\components\app\%%~nxF" "backups\step-1.13\%%~nxF" >nul
)
echo [OK] backup in backups\step-1.13
echo.

echo [2/3] copying the new files ...
set /a CNT=0
for %%F in ("%SRC%\*.tsx") do (
  copy /y "%%F" "src\components\app\%%~nxF" >nul
  if not errorlevel 1 (
    set /a CNT+=1
    echo      updated: %%~nxF
  ) else (
    echo      [X] failed: %%~nxF
  )
)
echo.
echo [OK] !CNT! file(s) copied
echo.

echo [3/3] type check ...
call npx tsc --noEmit
set RC=!errorlevel!
echo.
if !RC!==0 (
  echo [OK] TypeScript: 0 errors
) else (
  echo [X] TypeScript reported errors ^(see above^)
)

echo.
echo ============================================================
echo   NEXT: build
echo ============================================================
echo   Run this in the same window:
echo       npm run build
echo.
echo   If the build is green, commit:
echo       git add -A
echo       git commit -m "feat(1.13): previous-question button + remove difficulty badge"
echo       git push
echo.
echo   If something is wrong, restore the backup:
echo       copy /y "backups\step-1.13\*.tsx" "src\components\app\"
echo.
pause
exit /b 0

:NOTFOUND
echo [X] Could not find the project.
echo     Put this folder into  D:\Vakilay\project\handoff\  and run again.
pause
exit /b 1
