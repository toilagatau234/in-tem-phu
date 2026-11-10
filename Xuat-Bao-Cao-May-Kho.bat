@echo off
REM ===================================================================
REM TOOL XUAT BAO CAO TOAN DIEN MAY KHO RA FILE TEXT CHO ANTIGRAVITY
REM ===================================================================
title XUAT BAO CAO MAY KHO
cd /d "%~dp0"

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\xuat_bao_cao.ps1"
echo.
pause
