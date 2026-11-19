[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host "   CONG CU SUA TRIET DE LOI MAY IN TEM KHONG RA GIAY              " -ForegroundColor Cyan
Write-Host "   Ho tro ca 2 may: Xprinter (192.168.1.183) & KPOS (192.168.1.63) " -ForegroundColor Cyan
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host ""

# 1. Kiem tra quyen Administrator
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Host "[X] LOI: Ban can chay bang quyen Administrator de sua he thong Windows!" -ForegroundColor Red
    Write-Host "    Hay dong cua so nay, nhap chuot phai vao file .bat va chon 'Run as administrator'." -ForegroundColor Yellow
    Write-Host ""
    pause
    exit 1
}

Write-Host "Ban muon sua loi cho may in nao?" -ForegroundColor White
Write-Host "  [1] Sua CA 2 MAY: Xprinter XP-365B (192.168.1.183) + KPOS 365B (192.168.1.63)" -ForegroundColor Green
Write-Host "  [2] Chi sua Xprinter XP-365B (IP 192.168.1.183)" -ForegroundColor White
Write-Host "  [3] Chi sua KPOS 365B (IP 192.168.1.63)" -ForegroundColor White
Write-Host ""
$fixMode = Read-Host "Nhap lua chon (1, 2 hoac 3 - nhan ENTER de chon 1)"
if (-not $fixMode) { $fixMode = "1" }
$fixMode = $fixMode.Trim()

Write-Host ""
Write-Host "[1/4] Dang dung dich vu Print Spooler va don sach lenh in bi ket..." -ForegroundColor Gray
try {
    Stop-Service Spooler -Force -ErrorAction SilentlyContinue
    $spoolPath = "C:\Windows\System32\spool\PRINTERS\*"
    Remove-Item $spoolPath -Force -ErrorAction SilentlyContinue
    Start-Service Spooler -ErrorAction SilentlyContinue
    Write-Host "[OK] Da don sach toan bo hang doi in bi nghen!" -ForegroundColor Green
} catch {
    Write-Host ("[!] Canh bao don spooler: " + $_.Exception.Message) -ForegroundColor Yellow
}

$ssdal = $null
foreach ($root in @("C:\Program Files\Seagull\Printer Drivers\Packages", "C:\Program Files (x86)\Seagull\Printer Drivers\Packages", "C:\Seagull")) {
    if (Test-Path $root) {
        $found = Get-ChildItem -Path $root -Filter "ssdal.exe" -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($found) { $ssdal = $found.FullName; break }
    }
}
$sdsFile = Join-Path $PSScriptRoot "..\driver\xprinter_58x40.sds"

function Repair-NetworkRollPrinter([string]$label, [string]$defaultName, [string]$namePattern, [string]$defaultIp) {
    $p = Get-Printer -Name $defaultName -ErrorAction SilentlyContinue
    if (-not $p) {
        $p = Get-Printer -ErrorAction SilentlyContinue | Where-Object { $_.Name -match $namePattern } | Select-Object -First 1
    }

    # Neu may dang cam USB va thiet bi USBPRINT dang online, hoi nguoi dung giu USB hay doi sang IP
    if ($p -and $p.PortName -like "USB*") {
        $usbLive = @(Get-CimInstance Win32_PnPEntity -Filter "PNPDeviceID LIKE 'USBPRINT%'" -ErrorAction SilentlyContinue | Where-Object { $_.Status -eq "OK" -and $_.PNPDeviceID -match ($p.PortName + "$") })
        if ($usbLive.Count -gt 0) {
            Write-Host ""
            Write-Host ("-------------------------------------------------------------------") -ForegroundColor Cyan
            Write-Host ("  MAY " + $p.Name + " DANG CAM TRUC TIEP QUA USB (" + $p.PortName + ")") -ForegroundColor Green
            Write-Host ("-------------------------------------------------------------------") -ForegroundColor Cyan
            $keepUsb = Read-Host ("Ban co muon GIU nguyen cong USB " + $p.PortName + " khong? (y = Giu USB [Mac dinh], n = Chuyen sang IP " + $defaultIp + ")")
            if (-not $keepUsb -or $keepUsb.Trim().ToLower() -ne "n") {
                Write-Host ("[OK] Giu nguyen ket noi USB '" + $p.Name + "' tai " + $p.PortName + ".") -ForegroundColor Green
                return $p.Name
            }
        }
    }

    $printerIp = $defaultIp
    if ($p -and $p.PortName -like "IP_*") {
        $printerIp = $p.PortName.Substring(3)
    }

    Write-Host ""
    Write-Host "-------------------------------------------------------------------" -ForegroundColor Cyan
    Write-Host ("  DANG XU LY MAY: " + $label + " (IP: " + $printerIp + ")") -ForegroundColor Cyan
    Write-Host "-------------------------------------------------------------------" -ForegroundColor Cyan

    $portName = "IP_" + $printerIp
    $pingOk = Test-Connection -ComputerName $printerIp -Count 2 -Quiet -ErrorAction SilentlyContinue
    if ($pingOk) {
        Write-Host ("[OK] Ping thanh cong toi IP: " + $printerIp) -ForegroundColor Green
    } else {
        Write-Host ("[!] Chua thay phan hoi ping tai IP: " + $printerIp + " (kiem tra day mang/nguon/dai mang).") -ForegroundColor Yellow
    }

    try {
        $existingPort = Get-PrinterPort -Name $portName -ErrorAction SilentlyContinue
        if (-not $existingPort) {
            Add-PrinterPort -Name $portName -PrinterHostAddress $printerIp -PortNumber 9100 -ErrorAction Stop
        }
        $regPath = "HKLM:\SYSTEM\CurrentControlSet\Control\Print\Monitors\Standard TCP/IP Port\Ports\$portName"
        if (Test-Path $regPath) {
            Set-ItemProperty -Path $regPath -Name "SNMP Enabled" -Value 0 -Type DWord -ErrorAction SilentlyContinue
            Set-ItemProperty -Path $regPath -Name "Protocol" -Value 1 -Type DWord -ErrorAction SilentlyContinue
            Set-ItemProperty -Path $regPath -Name "PortNumber" -Value 9100 -Type DWord -ErrorAction SilentlyContinue
        }
        Write-Host ("[OK] Da cau hinh cong " + $portName + " va TAT SNMP Offline.") -ForegroundColor Green
    } catch {
        Write-Host ("[!] Loi tao/cau hinh cong " + $portName + ": " + $_.Exception.Message) -ForegroundColor Yellow
    }

    $targetName = $defaultName
    if ($p) {
        $targetName = $p.Name
        try {
            Set-Printer -Name $targetName -PortName $portName -ErrorAction Stop
            Write-Host ("[OK] Da gan may in '" + $targetName + "' vao cong: " + $portName) -ForegroundColor Green
        } catch {
            Write-Host ("[!] Khong the gan cong cho '" + $targetName + "': " + $_.Exception.Message) -ForegroundColor Yellow
        }
    } else {
        $drv = Get-PrinterDriver -ErrorAction SilentlyContinue | Where-Object { $_.Name -eq "Xprinter XP-365B" -or $_.Name -match "Xprinter|XP-365|KPOS" } | Select-Object -First 1
        if ($drv) {
            try {
                Add-Printer -Name $defaultName -DriverName $drv.Name -PortName $portName -ErrorAction Stop
                $targetName = $defaultName
                if ($ssdal -and (Test-Path $sdsFile)) {
                    Start-Process -FilePath $ssdal -ArgumentList "/p `"$targetName`" settings import `"$sdsFile`"" -NoNewWindow -Wait -ErrorAction SilentlyContinue
                }
                Write-Host ("[OK] Da tao moi may in '" + $targetName + "' tren cong " + $portName + " (kho 58x40).") -ForegroundColor Green
            } catch {
                Write-Host ("[X] Khong the tao may in '" + $defaultName + "': " + $_.Exception.Message) -ForegroundColor Red
                return $null
            }
        } else {
            Write-Host ("[X] Chua co driver Xprinter trong he thong de tao '" + $defaultName + "'! Hay chay '3-Cau-Hinh-May-In-Xprinter.bat' truoc.") -ForegroundColor Red
            return $null
        }
    }
    return $targetName
}

$fixedPrinters = New-Object System.Collections.Generic.List[string]

Write-Host ""
Write-Host "[2/4] Dang cap nhat cong mang va tat SNMP Offline..." -ForegroundColor Gray
if ($fixMode -eq "1" -or $fixMode -eq "2") {
    $xpFixed = Repair-NetworkRollPrinter "Xprinter XP-365B" "Xprinter XP-365B" "Xprinter|XP-365" "192.168.1.183"
    if ($xpFixed) { $fixedPrinters.Add($xpFixed) }
}
if ($fixMode -eq "1" -or $fixMode -eq "3") {
    $kpFixed = Repair-NetworkRollPrinter "KPOS 365B" "KPOS 365B" "KPOS|4BARCODE|3B-365" "192.168.1.63"
    if ($kpFixed) { $fixedPrinters.Add($kpFixed) }
}

Write-Host ""
Write-Host "[3/4] Dang khoi dong lai Print Spooler va mo Firewall cong 3000..." -ForegroundColor Gray
Restart-Service Spooler -Force -ErrorAction SilentlyContinue
netsh advfirewall firewall delete rule name="Allow_TramIn_Port_3000" | Out-Null
netsh advfirewall firewall add rule name="Allow_TramIn_Port_3000" dir=in action=allow protocol=TCP localport=3000 | Out-Null
Write-Host "[OK] Print Spooler va Firewall cong 3000 da san sang." -ForegroundColor Green

Write-Host ""
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host "  [4/4] IN THU 1 TEM TEST XAC NHAN                                " -ForegroundColor Cyan
Write-Host "===================================================================" -ForegroundColor Cyan
$askTest = Read-Host "Ban co muon in thu 1 TEM TEST cho moi may vua sua khong? (y/n - ENTER de in test)"
if (-not $askTest -or $askTest.Trim().ToLower() -eq "y") {
    $testPng = Join-Path $PSScriptRoot "..\data_debug\test_sample.png"
    if (-not (Test-Path $testPng)) {
        Add-Type -AssemblyName System.Drawing
        $bmp = New-Object System.Drawing.Bitmap 219, 151
        $g = [System.Drawing.Graphics]::FromImage($bmp)
        $g.Clear([System.Drawing.Color]::White)
        $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::Black, 2)
        $g.DrawRectangle($pen, 2, 2, 215, 147)
        $fontTitle = New-Object System.Drawing.Font("Arial", 10, [System.Drawing.FontStyle]::Bold)
        $fontSub = New-Object System.Drawing.Font("Arial", 8, [System.Drawing.FontStyle]::Regular)
        $g.DrawString("TEM TEST MAY KHO", $fontTitle, [System.Drawing.Brushes]::Black, 15, 20)
        $g.DrawString("KHO DAI TAI LOI", $fontSub, [System.Drawing.Brushes]::Black, 15, 45)
        $g.DrawString("Ket noi: SUA LOI OK", $fontSub, [System.Drawing.Brushes]::Black, 15, 70)
        $g.DrawString("Thoi gian: " + (Get-Date -Format "dd/MM/yyyy HH:mm"), $fontSub, [System.Drawing.Brushes]::Black, 15, 95)
        $g.Dispose()
        $bmp.Save($testPng, [System.Drawing.Imaging.ImageFormat]::Png)
        $bmp.Dispose()
    }

    $psPrint = Join-Path $PSScriptRoot "print_image.ps1"
    foreach ($tName in $fixedPrinters) {
        Write-Host ("Dang gui 1 tem test toi '" + $tName + "'...") -ForegroundColor Gray
        try {
            $out = powershell -NoProfile -ExecutionPolicy Bypass -File $psPrint -ImagePath $testPng -PrinterName $tName -Copies 1 -ShowNumbering 0 -PaperMode "roll58x40" 2>&1
            if ($LASTEXITCODE -eq 0) {
                Write-Host ("[OK] Da gui lenh in thanh cong toi '" + $tName + "'!") -ForegroundColor Green
            } else {
                Write-Host ("[X] Loi in toi '" + $tName + "': " + ($out -join " ")) -ForegroundColor Red
            }
        } catch {
            Write-Host ("[X] Loi in toi '" + $tName + "': " + $_.Exception.Message) -ForegroundColor Red
        }
    }
}

Write-Host ""
Write-Host "===================================================================" -ForegroundColor Green
Write-Host "  DA HOAN TAT SUA LOI!                                            " -ForegroundColor Green
Write-Host "  Bay gio ban co the mo lai '1-Khoi-Dong-Tram-In.bat'.            " -ForegroundColor Green
Write-Host "===================================================================" -ForegroundColor Green
Write-Host ""
