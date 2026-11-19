@echo off
REM ===================================================================
REM MO GIAO DIEN IN TEM PHU (HO TRO XPRINTER XP-365B + KPOS 365B + A4)
REM ===================================================================
title MO GIAO DIEN IN TEM PHU
cd /d "%~dp0"

echo Dang mo giao dien in tem...
if exist "C:\Program Files\Google\Chrome\Application\chrome.exe" (
    start "" "C:\Program Files\Google\Chrome\Application\chrome.exe" "%~dp0index.html"
    exit /b
)
if exist "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" (
    start "" "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" "%~dp0index.html"
    exit /b
)
start "" "%~dp0index.html"
