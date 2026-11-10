@echo off
REM ===================================================================
REM TOOL BAT KET NOI TU XA CHO ANTIGRAVITY HO TRO MAY KHO
REM ===================================================================
title BAT KET NOI TU XA CHO ANTIGRAVITY
cd /d "%~dp0"

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\scripts\enable_remote_access.ps1"
echo.
pause
