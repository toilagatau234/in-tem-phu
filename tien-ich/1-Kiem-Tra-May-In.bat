@echo off
REM ===================================================================
REM TOOL KIEM TRA VA CHAN DOAN MAY IN TEM - KHO DAI TAI LOI
REM ===================================================================
title KIEM TRA CHAN DOAN MAY IN
cd /d "%~dp0"

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\scripts\kiem_tra_may_in.ps1"
echo.
pause
