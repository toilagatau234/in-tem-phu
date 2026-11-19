@echo off
REM ===================================================================
REM TOOL CAI DAT NET DHCP CHO CA 2 MAY IN (XPRINTER XP-365B & KPOS 365B)
REM ===================================================================
title CAI DAT NET DHCP CHO MAY IN (XPRINTER / KPOS 365B)
cd /d "%~dp0"

echo ===================================================================
echo    CONG CU CAI DAT MANG / BAT DHCP CHO XPRINTER XP-365B & KPOS 365B
echo ===================================================================
echo.
echo Ban muon thuc hien theo cach nao?
echo.
echo   [1] Tu dong gui lenh bat DHCP qua cap USB cho may in dang cam (Nhanh nhat)
echo   [2] Mo giao dien phan mem Diagnostic Tool V1.036b
echo.
set /p choice="Nhap lua chon cua ban (1 hoac 2, ENTER de chon 1): "
if "%choice%"=="" set choice=1

if "%choice%"=="2" goto open_gui

:auto_cmd
echo.
echo Dang tu dong quet may in USB va gui lenh NET DHCP...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\scripts\configure_kpos_dhcp.ps1"
echo.
pause
exit /b

:open_gui
echo.
echo Dang khoi chay Diagnostic Tool...
start "" "%~dp0..\driver\Diagnostic Tool V1.036b\Diagnostic Tool.exe"
exit /b
