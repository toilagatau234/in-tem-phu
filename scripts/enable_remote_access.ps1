[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host "   BAT KET NOI TU XA (WINRM) CHO ANTIGRAVITY SUA MAY KHO          " -ForegroundColor Cyan
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host ""

# 1. Kiem tra quyen Administrator
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Host "[X] LOI: Can chay voi quyen Administrator!" -ForegroundColor Red
    Write-Host "    Hay nhap chuot phai vao file .bat va chon 'Run as administrator'." -ForegroundColor Yellow
    Write-Host ""
    pause
    exit 1
}

Write-Host "[1/4] Dang kich hoat dich vu WinRM (Windows Remote Management)..." -ForegroundColor Gray
try {
    Enable-PSRemoting -Force -SkipNetworkProfileCheck -ErrorAction SilentlyContinue
    Set-Service WinRM -StartupType Automatic -ErrorAction SilentlyContinue
    Start-Service WinRM -ErrorAction SilentlyContinue
    Write-Host "[OK] Dich vu WinRM da san sang!" -ForegroundColor Green
} catch {
    Write-Host ("[!] Canh bao WinRM: " + $_.Exception.Message) -ForegroundColor Yellow
}

Write-Host ""
Write-Host "[2/4] Dang cau hinh danh sach may tin cay (TrustedHosts)..." -ForegroundColor Gray
try {
    Set-Item WSMan:\localhost\Client\TrustedHosts -Value "*" -Force -ErrorAction SilentlyContinue
    Write-Host "[OK] Da cau hinh TrustedHosts!" -ForegroundColor Green
} catch {
    Write-Host ("[!] Canh bao TrustedHosts: " + $_.Exception.Message) -ForegroundColor Yellow
}

Write-Host ""
Write-Host "[3/4] Dang mo cong Tuong lua Windows (Firewall Port 5985 & Port 3000)..." -ForegroundColor Gray
try {
    netsh advfirewall firewall delete rule name="Allow_WinRM_Antigravity" | Out-Null
    netsh advfirewall firewall add rule name="Allow_WinRM_Antigravity" dir=in action=allow protocol=TCP localport=5985 | Out-Null
    netsh advfirewall firewall delete rule name="Allow_TramIn_Port_3000" | Out-Null
    netsh advfirewall firewall add rule name="Allow_TramIn_Port_3000" dir=in action=allow protocol=TCP localport=3000 | Out-Null
    Write-Host "[OK] Da mo cong tuong lua 5985 (WinRM) va 3000 (Tram in)!" -ForegroundColor Green
} catch {
    Write-Host ("[!] Canh bao Firewall: " + $_.Exception.Message) -ForegroundColor Yellow
}

Write-Host ""
Write-Host "[4/4] THONG TIN KET NOI MAY KHO:" -ForegroundColor Cyan
Write-Host "-------------------------------------------------------------------" -ForegroundColor Gray
$pcName = $env:COMPUTERNAME
Write-Host ("  * Ten may kho (Computer Name) : " + $pcName) -ForegroundColor White

$ips = Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -notlike "*Loopback*" -and $_.IPAddress -notlike "169.254*" } | Select-Object -ExpandProperty IPAddress
Write-Host "  * Cac dia chi IP cua may kho  :" -ForegroundColor White
foreach ($ip in $ips) {
    Write-Host ("      -> IP: " + $ip) -ForegroundColor Green
}
Write-Host "-------------------------------------------------------------------" -ForegroundColor Gray
Write-Host ""
Write-Host ">>> BUOC TIEP THEO:" -ForegroundColor Yellow
Write-Host "Hay copy dia chi IP (vi du: " + ($ips | Select-Object -First 1) + ") va gui vao o chat cho fen Antigravity!" -ForegroundColor White
Write-Host "Antigravity se ket noi truc tiep vao may kho nay de kiem tra va sua loi ngay lap tuc." -ForegroundColor Green
Write-Host ""
