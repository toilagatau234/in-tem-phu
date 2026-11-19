[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

# 0. Kiem tra quyen Administrator
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Host "[!] CANH BAO: Ban dang chay voi quyen thong thuong (Chua phai Admin)." -ForegroundColor Yellow
    Write-Host "    Neu he thong bao loi cap nhat cong mang, hay dong cua so nay, nhap chuot" -ForegroundColor Yellow
    Write-Host "    phai vao file .bat va chon 'Run as administrator'." -ForegroundColor Yellow
    Write-Host ""
}

Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host "  CONG CU CAI DAT & CAU HINH MAY IN TEM 58x40 (XPRINTER + KPOS)    " -ForegroundColor Cyan
Write-Host "         (Ho tro ca Ket noi Cap USB va Mang LAN / Ethernet)        " -ForegroundColor Cyan
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host ""

# 1. Dam bao driver Xprinter/Seagull da co trong he thong
$drv = Get-PrinterDriver -ErrorAction SilentlyContinue | Where-Object { $_.Name -eq "Xprinter XP-365B" -or $_.Name -match "Xprinter|XP-365|KPOS" } | Select-Object -First 1
if (-not $drv) {
    Write-Host "[!] May tinh nay chua co driver 'Xprinter XP-365B' (dung chung cho Xprinter va KPOS 365B)." -ForegroundColor Yellow
    $driverExe = Join-Path $PSScriptRoot "..\driver\Cai-Dat-Driver-Xprinter-XP365B.exe"
    if (Test-Path $driverExe) {
        Write-Host "-> Dang mo trinh cai dat Seagull. Hay cai dat theo huong dan tren man hinh..." -ForegroundColor White
        Start-Process -FilePath $driverExe -Wait
        $drv = Get-PrinterDriver -ErrorAction SilentlyContinue | Where-Object { $_.Name -eq "Xprinter XP-365B" -or $_.Name -match "Xprinter|XP-365|KPOS" } | Select-Object -First 1
    } else {
        Write-Host "[X] Khong tim thay file driver trong thu muc driver." -ForegroundColor Red
    }
}

$driverNameToUse = if ($drv) { $drv.Name } else { "Xprinter XP-365B" }
Write-Host ("[+] Driver san sang: " + $driverNameToUse) -ForegroundColor Green
Write-Host ""

Write-Host "Ban muon cau hinh may in nao?" -ForegroundColor White
Write-Host "  [1] Xprinter XP-365B (Mac dinh mang LAN IP 192.168.1.183 hoac USB)" -ForegroundColor White
Write-Host "  [2] KPOS 365B (Mac dinh mang LAN IP 192.168.1.63 hoac USB)" -ForegroundColor White
Write-Host "  [3] Cau hinh CA 2 MAY (Xprinter 192.168.1.183 + KPOS 192.168.1.63)" -ForegroundColor Green
Write-Host ""
$machineChoice = Read-Host "Nhap lua chon cua ban (1, 2 hoac 3 - nhan ENTER de chon 3)"
if (-not $machineChoice) { $machineChoice = "3" }
$machineChoice = $machineChoice.Trim()

# Tim ssdal.exe va preset 58x40mm
$ssdal = $null
foreach ($path in @(
    "C:\Program Files\Seagull\Printer Drivers\Packages",
    "C:\Program Files (x86)\Seagull\Printer Drivers\Packages",
    "C:\Seagull",
    "C:\Program Files\Seagull",
    "C:\Program Files (x86)\Seagull"
)) {
    if (Test-Path $path) {
        $found = Get-ChildItem -Path $path -Filter "ssdal.exe" -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($found) { $ssdal = $found; break }
    }
}
$sdsFile = Join-Path $PSScriptRoot "..\driver\xprinter_58x40.sds"

function Configure-RollPrinter([string]$printerName, [string]$searchPattern, [string]$defaultIp) {
    Write-Host ""
    Write-Host "===================================================================" -ForegroundColor Cyan
    Write-Host ("  CAU HINH MAY IN: " + $printerName) -ForegroundColor Cyan
    Write-Host "===================================================================" -ForegroundColor Cyan

    $p = Get-Printer -Name $printerName -ErrorAction SilentlyContinue
    if (-not $p) {
        $p = Get-Printer -ErrorAction SilentlyContinue | Where-Object { $_.Name -match $searchPattern } | Select-Object -First 1
    }

    if ($p) {
        $printerName = $p.Name
        Write-Host ("[+] Da tim thay '" + $printerName + "' (Cong hien tai: " + $p.PortName + ")") -ForegroundColor Green
    } else {
        Write-Host ("[*] Chua co hang doi '" + $printerName + "', se tu dong tao moi sau khi chon cong.") -ForegroundColor Yellow
    }

    Write-Host ""
    Write-Host ("Chon kieu ket noi cho " + $printerName + ":") -ForegroundColor White
    Write-Host ("  [1] Mang LAN / Ethernet IP (Mac dinh: " + $defaultIp + ")") -ForegroundColor White
    Write-Host "  [2] Cap USB truc tiep" -ForegroundColor White
    $connChoice = Read-Host "Nhap lua chon (1 hoac 2, mac dinh la 1)"
    if (-not $connChoice) { $connChoice = "1" }
    $connChoice = $connChoice.Trim()

    $targetPort = $null
    if ($connChoice -eq "2") {
        $setupUsb = Join-Path $PSScriptRoot "setup_kpos_usb.ps1"
        if (Test-Path $setupUsb) {
            & $setupUsb -Silent | Out-Null
        }
        $pAfter = Get-Printer -Name $printerName -ErrorAction SilentlyContinue
        if ($pAfter -and $pAfter.PortName -like "USB*") {
            $targetPort = $pAfter.PortName
            Write-Host ("[OK] Dang dung cong USB: " + $targetPort) -ForegroundColor Green
        } else {
            $usbPorts = @(Get-PrinterPort | Where-Object { $_.Name -like "USB*" } | Sort-Object Name)
            if ($usbPorts.Count -gt 0) {
                $targetPort = $usbPorts[-1].Name
            }
        }
    } else {
        $suggestedIp = if ($p -and $p.PortName -like "IP_*") { $p.PortName.Substring(3) } else { $defaultIp }
        $printerIp = Read-Host ("Nhap dia chi IP cho " + $printerName + " (Nhan ENTER de dung " + $suggestedIp + ")")
        if ($printerIp) { $printerIp = $printerIp.Trim() }
        if (-not $printerIp) { $printerIp = $suggestedIp }

        Write-Host ("Dang kiem tra ping toi IP: " + $printerIp + "...") -ForegroundColor Gray
        $pingOk = Test-Connection -ComputerName $printerIp -Count 2 -Quiet -ErrorAction SilentlyContinue
        if ($pingOk) {
            Write-Host ("[+] PING THANH CONG toi " + $printerIp) -ForegroundColor Green
        } else {
            Write-Host ("[!] Chua ping thay IP " + $printerIp + ". Kiem tra lai day mang, nguon may in va dai mang.") -ForegroundColor Yellow
        }

        $targetPort = "IP_" + $printerIp
        try {
            $existingPort = Get-PrinterPort -Name $targetPort -ErrorAction SilentlyContinue
            if (-not $existingPort) {
                Add-PrinterPort -Name $targetPort -PrinterHostAddress $printerIp -PortNumber 9100 -ErrorAction Stop
            }
            $regPath = "HKLM:\SYSTEM\CurrentControlSet\Control\Print\Monitors\Standard TCP/IP Port\Ports\$targetPort"
            if (Test-Path $regPath) {
                Set-ItemProperty -Path $regPath -Name "SNMP Enabled" -Value 0 -Type DWord -ErrorAction SilentlyContinue
                Set-ItemProperty -Path $regPath -Name "Protocol" -Value 1 -Type DWord -ErrorAction SilentlyContinue
                Set-ItemProperty -Path $regPath -Name "PortNumber" -Value 9100 -Type DWord -ErrorAction SilentlyContinue
                Restart-Service Spooler -Force -ErrorAction SilentlyContinue
            }
            Write-Host ("[OK] Da san sang cong mang " + $targetPort + " (SNMP=0).") -ForegroundColor Green
        } catch {
            Write-Host ("[X] Khong the tao cong mang: " + $_.Exception.Message) -ForegroundColor Red
        }
    }

    if ($p -and $targetPort) {
        try {
            Set-Printer -Name $printerName -PortName $targetPort -ErrorAction Stop
            Write-Host ("[OK] Da cap nhat '" + $printerName + "' -> " + $targetPort) -ForegroundColor Green
        } catch {
            Write-Host ("[!] Khong the doi cong: " + $_.Exception.Message) -ForegroundColor Yellow
        }
    } elseif (-not $p -and $targetPort) {
        try {
            Add-Printer -Name $printerName -DriverName $driverNameToUse -PortName $targetPort -ErrorAction Stop
            Write-Host ("[OK] Da tao moi may in '" + $printerName + "' -> " + $targetPort) -ForegroundColor Green
        } catch {
            Write-Host ("[X] Khong the tao may in '" + $printerName + "': " + $_.Exception.Message) -ForegroundColor Red
            return $null
        }
    }

    if ($ssdal -and (Test-Path $sdsFile)) {
        Start-Process -FilePath $ssdal.FullName -ArgumentList ("/p `"$printerName`" settings import `"" + $sdsFile + "`"") -NoNewWindow -Wait
        Write-Host ("[OK] Da nap preset kho tem 58x40mm (Gap 3mm) cho '" + $printerName + "'!") -ForegroundColor Green
    }

    try {
        $cfg = Get-PrintConfiguration -PrinterName $printerName -ErrorAction Stop
        $pt = $cfg.PrintTicketXML
        if ($pt.Contains('<psf:Option name="psk:Landscape"/>')) {
            $pt = $pt.Replace('<psf:Option name="psk:Landscape"/>', '<psf:Option name="psk:Portrait"/>')
        }
        Set-PrintConfiguration -PrinterName $printerName -PrintTicketXml $pt -ErrorAction SilentlyContinue
    } catch {}

    Add-Type -AssemblyName System.Drawing
    $testDoc = New-Object System.Drawing.Printing.PrintDocument
    $testDoc.PrinterSettings.PrinterName = $printerName
    $foundPaper = $null
    foreach ($paper in $testDoc.PrinterSettings.PaperSizes) {
        if (($paper.Width -ge 220 -and $paper.Width -le 235 -and $paper.Height -ge 150 -and $paper.Height -le 165) -or
            ($paper.Width -ge 150 -and $paper.Width -le 165 -and $paper.Height -ge 220 -and $paper.Height -le 235)) {
            $foundPaper = $paper; break
        }
    }
    if (-not $foundPaper) {
        foreach ($paper in $testDoc.PrinterSettings.PaperSizes) {
            if ($paper.PaperName -eq "58x40" -or $paper.PaperName -eq "USER") {
                $foundPaper = $paper; break
            }
        }
    }
    if ($foundPaper) { $testDoc.DefaultPageSettings.PaperSize = $foundPaper }
    $testDoc.DefaultPageSettings.Landscape = ($testDoc.DefaultPageSettings.PaperSize.Width -le $testDoc.DefaultPageSettings.PaperSize.Height)
    $bW = $testDoc.DefaultPageSettings.Bounds.Width
    $bH = $testDoc.DefaultPageSettings.Bounds.Height
    Write-Host ("Vung in thuc te (Bounds): " + $bW + " x " + $bH) -ForegroundColor $(if ($bW -eq 228 -and $bH -eq 157) { "Green" } else { "Yellow" })
    $testDoc.Dispose()

    return $printerName
}

$configuredList = New-Object System.Collections.Generic.List[string]
if ($machineChoice -eq "1" -or $machineChoice -eq "3") {
    $resXp = Configure-RollPrinter "Xprinter XP-365B" "Xprinter|XP-365" "192.168.1.183"
    if ($resXp) { $configuredList.Add($resXp) }
}
if ($machineChoice -eq "2" -or $machineChoice -eq "3") {
    $resKp = Configure-RollPrinter "KPOS 365B" "KPOS|4BARCODE|3B-365" "192.168.1.63"
    if ($resKp) { $configuredList.Add($resKp) }
}

Write-Host ""
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host "  LUU Y HIEU CHUAN CAM BIEN RAN TEM (GAP SENSOR)                  " -ForegroundColor Cyan
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host "(*) NEU MAY IN BI IN DE RAN TEM HOAC CAT NGANG CHU:" -ForegroundColor Yellow
Write-Host "  1. Tat cong tac nguon may in -> Nhan GIU nut [FEED]." -ForegroundColor White
Write-Host "  2. Bat nguon (van giu nut FEED) -> Cho 2 tieng 'BIP BIP' thi buong tay." -ForegroundColor White
Write-Host ""

$testChoice = Read-Host "Ban co muon in thu 1 TEM TEST cho moi may vua cau hinh khong? (y/n)"
if ($testChoice -and ($testChoice.Trim().ToLower() -eq "y")) {
    $testPng = Join-Path $PSScriptRoot "..\data_debug\test_sample.png"
    $psPrint = Join-Path $PSScriptRoot "print_image.ps1"
    foreach ($pTarget in $configuredList) {
        Write-Host ("Dang gui 1 tem test ra '" + $pTarget + "'...") -ForegroundColor Gray
        powershell -NoProfile -ExecutionPolicy Bypass -File $psPrint -ImagePath $testPng -PrinterName $pTarget -Copies 1 -ShowNumbering 0 -PaperMode "roll58x40"
    }
}

Write-Host ""
Write-Host "===================================================================" -ForegroundColor Green
Write-Host "  HOAN TAT THIET LAP! Hay mo '1-Khoi-Dong-Tram-In.bat' de su dung." -ForegroundColor Green
Write-Host "===================================================================" -ForegroundColor Green
Write-Host ""
