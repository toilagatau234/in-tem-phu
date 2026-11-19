@echo off
REM ===================================================================
REM MO CONG CU DIAGNOSTIC TOOL CHO XPRINTER XP-365B & KPOS 365B
REM ===================================================================
title MO TOOL CAI DAT MAY IN DIAGNOSTIC (XPRINTER / KPOS 365B)
cd /d "%~dp0"

echo ===================================================================
echo   DANG MO CONG CU DIAGNOSTIC TOOL V1.036b (XPRINTER & KPOS 365B)
echo ===================================================================
echo.
echo * Huong dan nhanh cho ca Xprinter XP-365B va KPOS 365B:
echo   1. Cam cap USB may in can cai vao may tinh, bat nguon may in.
echo   2. Tai giao dien Diagnostic Tool, muc Interface chon: USB.
echo   3. Bam nut "Ethernet Setup" (hoac tab Interface).
echo   4. Chon "DHCP" (hoac nhap IP tinh cung dai mang), sau do bam "Set IP".
echo   5. Tat may in, cam day mang LAN tu Router vao va bat lai nguon.
echo.

start "" "%~dp0Diagnostic Tool V1.036b\Diagnostic Tool.exe"
