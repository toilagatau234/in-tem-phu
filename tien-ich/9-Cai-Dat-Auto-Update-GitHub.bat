@echo off
REM ===================================================================
REM CAI DAT TU DONG KHOI DONG & GITHUB ACTIONS AUTO-UPDATE MAY KHO
REM ===================================================================
title CAI DAT AUTO-UPDATE GITHUB ACTIONS - KHO DAI TAI LOI
cd /d "%~dp0\.."

echo Dang thiet lap bien moi truong va tac vu tu khoi dong server...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\scripts\setup_github_runner.ps1" -AppDir "%~dp0.."

echo.
pause
