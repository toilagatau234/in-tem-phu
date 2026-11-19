@echo off
REM ===================================================================
REM TOOL SUA TRIET DE LOI MAY IN KHONG RA TEM (XPRINTER + KPOS 365B)
REM ===================================================================
title SUA LOI MAY IN KHONG RA TEM (XPRINTER + KPOS)
cd /d "%~dp0"

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\scripts\fix_printer.ps1"
echo.
pause
