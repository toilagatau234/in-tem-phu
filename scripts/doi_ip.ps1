[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "   CONG CU DOI IP MAY IN XPRINTER XP-365B (WIFI / LAN) " -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host ""

# 0. Kiem tra quyen Administrator
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Host "[!] CANH BAO: Ban dang chay voi quyen thong thuong." -ForegroundColor Yellow
    Write-Host "    De cap nhat cong may in Windows, hay nhap chuot phai vao file .bat" -ForegroundColor Yellow
    Write-Host "    va chon 'Run as administrator'." -ForegroundColor Yellow
    Write-Host ""
}

# 1. Tim may in Xprinter trong he thong
$currentPrinter = Get-Printer -Name "Xprinter XP-365B" -ErrorAction SilentlyContinue
if (-not $currentPrinter) {
    $currentPrinter = Get-Printer | Where-Object { 
        $_.Name -like "*Xprinter*" -or $_.Name -like "*XP-*" -or 
        $_.DriverName -like "*Xprinter*" -or $_.DriverName -like "*XP-*" 
    } | Select-Object -First 1
}

$printerTargetName = "Xprinter XP-365B"
if ($currentPrinter) {
    $printerTargetName = $currentPrinter.Name
    Write-Host ("[+] May in tem: " + $currentPrinter.Name) -ForegroundColor Green
    Write-Host ("* Cong dang ket noi hien tai: " + $currentPrinter.PortName) -ForegroundColor Yellow
} else {
    Write-Host "[!] Canh bao: Chua tim thay may in 'Xprinter XP-365B' trong he thong." -ForegroundColor Red
    Write-Host "    Hay chay 'Cau-Hinh-May-In-Xprinter.bat' truoc de cai dat driver." -ForegroundColor Gray
}

Write-Host ""
Write-Host "Meo: Tat may in, giu nut FEED va bat nguon de in phieu Self-Test xem IP." -ForegroundColor Gray
Write-Host ""

$newIp = Read-Host "Nhap dia chi IP moi cua may in (VD: 192.168.1.3)"
if ($newIp) { $newIp = $newIp.Trim() }

if (-not $newIp) {
    Write-Host "[!] Ban chua nhap dia chi IP. Thoat." -ForegroundColor Yellow
    exit
}

Write-Host ""
Write-Host ("Dang kiem tra ket noi toi " + $newIp + "...") -ForegroundColor Gray

$pingSuccess = Test-Connection -ComputerName $newIp -Count 2 -Quiet -ErrorAction SilentlyContinue
if ($pingSuccess) {
    Write-Host ("[+] Da tim thay may in tai IP: " + $newIp) -ForegroundColor Green
} else {
    Write-Host ("[!] Canh bao: Chua ping thay IP " + $newIp + ". Vui long kiem tra lai day mang va nguon may in.") -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Dang cap nhat cong in trong Windows..." -ForegroundColor Gray

$portName = "IP_" + $newIp
try {
    $existingPort = Get-PrinterPort -Name $portName -ErrorAction SilentlyContinue
    if (-not $existingPort) {
        Add-PrinterPort -Name $portName -PrinterHostAddress $newIp -PortNumber 9100 -ErrorAction Stop
    }
    # Tat SNMP de tranh loi Offline kinh dien cua Windows
    $regPath = "HKLM:\SYSTEM\CurrentControlSet\Control\Print\Monitors\Standard TCP/IP Port\Ports\$portName"
    if (Test-Path $regPath) {
        Set-ItemProperty -Path $regPath -Name "SNMP Enabled" -Value 0 -Type DWord -ErrorAction SilentlyContinue
        Set-ItemProperty -Path $regPath -Name "Protocol" -Value 1 -Type DWord -ErrorAction SilentlyContinue
        Set-ItemProperty -Path $regPath -Name "PortNumber" -Value 9100 -Type DWord -ErrorAction SilentlyContinue
        Restart-Service Spooler -Force -ErrorAction SilentlyContinue
    }
    Set-Printer -Name $printerTargetName -PortName $portName -ErrorAction Stop
    Write-Host ""
    Write-Host "========================================================" -ForegroundColor Green
    Write-Host ("  THANH CONG! May in da duoc chuyen sang IP: " + $newIp) -ForegroundColor Green
    Write-Host "========================================================" -ForegroundColor Green
} catch {
    Write-Host ""
    Write-Host ("[X] Loi khi cap nhat cong: " + $_.Exception.Message) -ForegroundColor Red
    if (-not $isAdmin) {
        Write-Host "    -> NGUYEN NHAN: Ban chua chay bang quyen Administrator!" -ForegroundColor Yellow
        Write-Host "    -> HAY CHUOT PHAI VAO FILE .BAT VA CHON 'Run as administrator'." -ForegroundColor Yellow
    }
}
Write-Host ""
