@echo off
REM ===================================================================
REM TAT TRAM IN TEM TU DONG (XPRINTER + KPOS 365B) TREN CONG 3000
REM ===================================================================
title TAT TRAM IN TEM - KHO DAI TAI LOI
cd /d "%~dp0"

echo Dang tat may chu in tem...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :3000 ^| findstr LISTENING') do (
    taskkill /f /pid %%a >nul 2>&1
)

echo Da tat may chu in tem tren cong 3000 thanh cong.
pause
