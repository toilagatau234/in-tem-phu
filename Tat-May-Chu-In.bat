@echo off
title TAT MAY CHU IN TEM - KHO DAI TAI LOI
cd /d "%~dp0"

echo Dang tat may chu in tem...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :3000 ^| findstr LISTENING') do (
    taskkill /f /pid %%a >nul 2>&1
)

echo Da tat may chu in tem tren cong 3000 thanh cong.
pause
