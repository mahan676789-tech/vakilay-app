@echo off
REM ==============================================================
REM  VAKILAY - double-click this file. Nothing to type.
REM  Runs GO-VAKILAY.ps1 next to it, keeps the window open.
REM ==============================================================
setlocal
cd /d "%~dp0"

echo.
echo  ============================================
echo    VAKILAY - automatic step runner
echo  ============================================

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0GO-VAKILAY.ps1" %*

echo.
echo  --------------------------------------------
echo   Finished. The report file is in this folder.
echo  --------------------------------------------
pause
