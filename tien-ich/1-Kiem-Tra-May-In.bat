@echo off
REM ===================================================================
REM TOOL KIEM TRA VA CHAN DOAN 2 MAY IN TEM (XPRINTER + KPOS 365B)
REM ===================================================================
title KIEM TRA CHAN DOAN 2 MAY IN (XPRINTER + KPOS)
cd /d "%~dp0"

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\scripts\kiem_tra_may_in.ps1"
echo.
pause
