@echo off
REM ===================================================================
REM DONG BO VA CAP NHAT PHAN MEM IN TEM (XPRINTER + KPOS 365B + A4)
REM ===================================================================
title DONG BO VA CAP NHAT PHAN MEM IN TEM
cd /d "%~dp0"

echo ===================================================================
echo   DANG DONG BO VA CAP NHAT PHAN MEM TU GITHUB
echo ===================================================================
echo.

where git >nul 2>&1
if errorlevel 1 (
    echo [LOI] May tinh chua cai Git de cap nhat tu dong.
    echo Vui long cai Git hoac copy thu cong tu may chu.
    echo.
    pause
    exit /b 1
)

echo Dang kiem tra va tai ban moi nhat ve...
git pull origin main

if errorlevel 1 (
    echo.
    echo [CANH BAO] Khong the cap nhat. Vui long kiem tra lai ket noi Internet hoac quyen truy cap.
) else (
    echo.
    echo ===================================================================
    echo   DA CAP NHAT PHAN MEM LEN BAN MOI NHAT THANH CONG!
    echo ===================================================================
)

echo.
pause
