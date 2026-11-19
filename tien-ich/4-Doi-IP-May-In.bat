@echo off
REM ===================================================================
REM TOOL DOI DIA CHI IP MAY IN (XPRINTER XP-365B / KPOS 365B)
REM ===================================================================
title DOI DIA CHI IP MAY IN (XPRINTER / KPOS 365B)
cd /d "%~dp0"

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\scripts\doi_ip.ps1"
echo.
pause
