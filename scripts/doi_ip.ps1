[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host "   CONG CU DOI DIA CHI IP MAY IN TEM (XPRINTER XP-365B / KPOS 365B)" -ForegroundColor Cyan
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host ""

# 0. Kiem tra quyen Administrator
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Host "[!] CANH BAO: Ban dang chay voi quyen thong thuong." -ForegroundColor Yellow
    Write-Host "    De cap nhat cong may in Windows, hay nhap chuot phai vao file .bat" -ForegroundColor Yellow
    Write-Host "    va chon 'Run as administrator'." -ForegroundColor Yellow
    Write-Host ""
}

# 1. Tim cac may in tem cuon trong he thong
$rollPrinters = @(Get-Printer -ErrorAction SilentlyContinue | Where-Object {
    $_.Name -match "Xprinter|XP-|KPOS|4BARCODE|3B-365|365B|iPOS|Barcode|Label|Thermal"
} | Sort-Object { if ($_.Name -match "Xprinter|XP-365") { 0 } else { 1 } }, Name)

$printerTargetName = "Xprinter XP-365B"
$defaultIpSuggestion = "192.168.1.183"

if ($rollPrinters.Count -eq 0) {
    Write-Host "[!] Canh bao: Chua tim thay may in tem nao trong he thong." -ForegroundColor Red
    Write-Host "    Hay chay '3-Cau-Hinh-May-In-Xprinter.bat' truoc de cai dat driver." -ForegroundColor Gray
    Write-Host ""
    exit 1
} elseif ($rollPrinters.Count -eq 1) {
    $chosen = $rollPrinters[0]
    $printerTargetName = $chosen.Name
    Write-Host ("[+] May in tem: " + $chosen.Name + " (Cong hien tai: " + $chosen.PortName + ")") -ForegroundColor Green
} else {
    Write-Host "Chon may in can doi dia chi IP:" -ForegroundColor White
    for ($i = 0; $i -lt $rollPrinters.Count; $i++) {
        $idx = $i + 1
        Write-Host ("  [" + $idx + "] " + $rollPrinters[$i].Name + "  (Cong hien tai: " + $rollPrinters[$i].PortName + ")") -ForegroundColor White
    }
    Write-Host ""
    $pick = Read-Host ("Nhap so may in (1-" + $rollPrinters.Count + ", ENTER de chon 1)")
    $pickNum = 1
    if ($pick -and [int]::TryParse($pick.Trim(), [ref]$pickNum) -and $pickNum -ge 1 -and $pickNum -le $rollPrinters.Count) {
        $chosen = $rollPrinters[$pickNum - 1]
    } else {
        $chosen = $rollPrinters[0]
    }
    $printerTargetName = $chosen.Name
    Write-Host ("[+] Da chon: " + $printerTargetName + " (Cong hien tai: " + $chosen.PortName + ")") -ForegroundColor Green
}

if ($printerTargetName -match "KPOS|4BARCODE|3B-365") {
    $defaultIpSuggestion = "192.168.1.63"
} else {
    $defaultIpSuggestion = "192.168.1.183"
}

Write-Host ""
Write-Host "Meo: Tat may in, giu nut FEED va bat nguon de in phieu Self-Test xem IP." -ForegroundColor Gray
Write-Host ("Mac dinh de xuat cho " + $printerTargetName + ": " + $defaultIpSuggestion) -ForegroundColor Gray
Write-Host ""

$newIp = Read-Host ("Nhap dia chi IP moi (Nhan ENTER de dung " + $defaultIpSuggestion + ", hoac go USB de ve cap USB)")
if ($newIp) { $newIp = $newIp.Trim() }
if (-not $newIp) { $newIp = $defaultIpSuggestion }

if ($newIp.ToUpper() -eq "USB") {
    $usbPorts = @(Get-PrinterPort | Where-Object { $_.Name -like "USB*" } | Sort-Object Name)
    if ($usbPorts.Count -eq 0) {
        Write-Host "[X] Khong tim thay cong USB nao trong Windows!" -ForegroundColor Red
        exit 1
    }
    Write-Host "Cac cong USB hien co:" -ForegroundColor White
    foreach ($u in $usbPorts) { Write-Host ("  - " + $u.Name) -ForegroundColor Gray }
    $usbPick = Read-Host ("Nhap ten cong USB (Mac dinh: " + $usbPorts[-1].Name + ")")
    if (-not $usbPick) { $usbPick = $usbPorts[-1].Name }
    try {
        Set-Printer -Name $printerTargetName -PortName $usbPick.Trim() -ErrorAction Stop
        Write-Host ("[OK] Da chuyen '" + $printerTargetName + "' sang cong " + $usbPick.Trim()) -ForegroundColor Green
    } catch {
        Write-Host ("[X] Loi doi cong USB: " + $_.Exception.Message) -ForegroundColor Red
    }
    exit
}

Write-Host ""
Write-Host ("Dang kiem tra ket noi toi " + $newIp + "...") -ForegroundColor Gray
$pingSuccess = Test-Connection -ComputerName $newIp -Count 2 -Quiet -ErrorAction SilentlyContinue
if ($pingSuccess) {
    Write-Host ("[+] Da tim thay may in tai IP: " + $newIp) -ForegroundColor Green
} else {
    Write-Host ("[!] Canh bao: Chua ping thay IP " + $newIp + ". Vui long kiem tra lai day mang, nguon may in va dai mang.") -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Dang cap nhat cong in trong Windows..." -ForegroundColor Gray

$portName = "IP_" + $newIp
try {
    $existingPort = Get-PrinterPort -Name $portName -ErrorAction SilentlyContinue
    if (-not $existingPort) {
        Add-PrinterPort -Name $portName -PrinterHostAddress $newIp -PortNumber 9100 -ErrorAction Stop
    }
    $regPath = "HKLM:\SYSTEM\CurrentControlSet\Control\Print\Monitors\Standard TCP/IP Port\Ports\$portName"
    if (Test-Path $regPath) {
        Set-ItemProperty -Path $regPath -Name "SNMP Enabled" -Value 0 -Type DWord -ErrorAction SilentlyContinue
        Set-ItemProperty -Path $regPath -Name "Protocol" -Value 1 -Type DWord -ErrorAction SilentlyContinue
        Set-ItemProperty -Path $regPath -Name "PortNumber" -Value 9100 -Type DWord -ErrorAction SilentlyContinue
        Restart-Service Spooler -Force -ErrorAction SilentlyContinue
    }
    Set-Printer -Name $printerTargetName -PortName $portName -ErrorAction Stop
    Write-Host ""
    Write-Host "===================================================================" -ForegroundColor Green
    Write-Host ("  THANH CONG! '" + $printerTargetName + "' da chuyen sang IP: " + $newIp) -ForegroundColor Green
    Write-Host "===================================================================" -ForegroundColor Green
} catch {
    Write-Host ""
    Write-Host ("[X] Loi khi cap nhat cong: " + $_.Exception.Message) -ForegroundColor Red
    if (-not $isAdmin) {
        Write-Host "    -> NGUYEN NHAN: Ban chua chay bang quyen Administrator!" -ForegroundColor Yellow
        Write-Host "    -> HAY CHUOT PHAI VAO FILE .BAT VA CHON 'Run as administrator'." -ForegroundColor Yellow
    }
}
Write-Host ""
