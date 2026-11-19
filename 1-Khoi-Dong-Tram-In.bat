@echo off
REM ===================================================================
REM KHOI DONG TRAM IN TEM PHU TU DONG (HO TRO SONG SONG XPRINTER + KPOS)
REM ===================================================================
title TRAM IN TU DONG (XPRINTER + KPOS) - KHO DAI TAI LOI
cd /d "%~dp0"

where node >nul 2>&1
if errorlevel 1 goto no_node

echo ===================================================================
echo   DANG KHOI DONG TRAM IN TEM PHU TU DONG - KHO DAI TAI LOI
echo ===================================================================
echo.
echo * Ho tro song song 2 may tem cuon 58x40: Xprinter XP-365B + KPOS 365B
echo * Che do: DIEN THOAI / MAY TRAM BAM LA MAY IN TU CHAY NGAY
echo * BAN KHONG CAN DUNG MAY TINH DE XAC NHAN!
echo.
echo ===================================================================

REM Tu dong mo trinh duyet tren may tinh sau 1 giay khi server san sang
start "" powershell -NoProfile -Command "Start-Sleep -Seconds 1; Start-Process 'http://localhost:3000'"

REM Chay may chu in tu dong bang Node.js
node "%~dp0server.js"
goto end

:no_node
echo ===================================================================
echo   THONG BAO: MAY TINH CHUA CO NODE.JS
echo ===================================================================
echo.
echo De su dung tinh nang in tu dien thoai, may tinh can cai Node.js.
echo Tai mien phi tai: https://nodejs.org
echo.
pause

:end
