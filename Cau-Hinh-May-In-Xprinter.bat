@echo off
title CAU HINH MAY IN XPRINTER XP-365B
cd /d "%~dp0"

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\setup_xprinter.ps1"
echo.
pause
