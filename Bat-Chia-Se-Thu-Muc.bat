@echo off
title BAT CHIA SE FOLDER IN TEM PHU QUA MANG LAN
cd /d "%~dp0"

echo ===================================================================
echo   DANG MO KHOA CHIA SE FOLDER QUA MANG CHO MAY KHO
echo ===================================================================
echo.

REM Chuyen mang Wi-Fi sang Private de Windows cho phep chia se file
powershell -NoProfile -Command "try { Set-NetConnectionProfile -InterfaceAlias 'Wi-Fi' -NetworkCategory Private -ErrorAction SilentlyContinue } catch {}"

REM Mo Firewall cho phep chia se file va may in (File and Printer Sharing)
netsh advfirewall firewall set rule group="File and Printer Sharing" new enable=Yes >nul 2>&1
netsh advfirewall firewall set rule group="Chia se Tep va May in" new enable=Yes >nul 2>&1

REM Tao lai share in-tem-phu cap quyen doc cho Everyone
net share in-tem-phu /delete >nul 2>&1
net share in-tem-phu="%~dp0." /grant:everyone,read >nul 2>&1

echo ===================================================================
echo   DA MO KHOA CHIA SE THANH CONG!
echo ===================================================================
echo.
echo Tren may kho, hay thu lai:
echo   1. Bam phim Windows + R
echo   2. Go: \\192.168.1.246\in-tem-phu
echo.
pause
