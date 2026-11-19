@echo off
REM ===================================================================
REM TOOL CAU HINH KHO GIAY 58x40 VA DRIVER (XPRINTER XP-365B + KPOS 365B)
REM ===================================================================
title CAU HINH MAY IN XPRINTER XP-365B & KPOS 365B
cd /d "%~dp0"

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\scripts\setup_xprinter.ps1"
echo.
pause
