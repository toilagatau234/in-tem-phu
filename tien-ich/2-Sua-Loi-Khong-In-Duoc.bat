@echo off
REM ===================================================================
REM TOOL SUA TRIET DE LOI MAY IN KHONG RA TEM (TAT SNMP OFFLINE)
REM ===================================================================
title SUA LOI MAY IN KHONG RA TEM
cd /d "%~dp0"

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\scripts\fix_printer.ps1"
echo.
pause
