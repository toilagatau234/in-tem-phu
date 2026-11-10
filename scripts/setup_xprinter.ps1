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
Write-Host "    CONG CU CAI DAT VA CAU HINH MAY IN XPRINTER XP-365B            " -ForegroundColor Cyan
Write-Host "         (Ho tro ca Ket noi Cap USB va Mang LAN / IP)              " -ForegroundColor Cyan
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host ""

# 1. Kiem tra xem may in da cai dat chua
$p = Get-Printer -Name "Xprinter XP-365B" -ErrorAction SilentlyContinue
if (-not $p) {
    $p = Get-Printer | Where-Object { 
        $_.Name -like "*Xprinter*" -or $_.Name -like "*XP-*" -or 
        $_.DriverName -like "*Xprinter*" -or $_.DriverName -like "*XP-*" 
    } | Select-Object -First 1
}

if (-not $p) {
    Write-Host "[!] May tinh nay chua co driver 'Xprinter XP-365B'." -ForegroundColor Yellow
    Write-Host "Dang khoi chay bo cai dat Driver Xprinter..." -ForegroundColor Gray
    
    $driverExe = Join-Path $PSScriptRoot "..\driver\Cai-Dat-Driver-Xprinter-XP365B.exe"
    if (Test-Path $driverExe) {
        Write-Host "-> Trinh cai dat Seagull dang mo. Hay lam theo huong dan de cai may in." -ForegroundColor White
        Start-Process -FilePath $driverExe -Wait
        # Kiem tra lai sau khi cai
        $p = Get-Printer | Where-Object { $_.Name -like "*Xprinter*" -or $_.Name -like "*XP-*" } | Select-Object -First 1
    } else {
        Write-Host "[X] Khong tim thay file driver trong thu muc driver." -ForegroundColor Red
    }
}

$printerTargetName = "Xprinter XP-365B"
if ($p) {
    $printerTargetName = $p.Name
    Write-Host ("[+] Da tim thay may in '" + $printerTargetName + "' trong he thong.") -ForegroundColor Green
    Write-Host ("    Cong hien tai: " + $p.PortName) -ForegroundColor Gray
} else {
    Write-Host "[!] Canh bao: Chua tim thay may in sau khi cai dat. Tiep tuc voi ten mac dinh." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host "  BUOC 2: CHON PHUONG THUC KET NOI (USB HOAC MANG LAN/IP)          " -ForegroundColor Cyan
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "May in Xprinter cua ban dang ket noi voi may tinh kho bang cach nao?" -ForegroundColor White
Write-Host "  [1] Cam day cap USB truc tiep vao may tinh kho (Pho bien nhat)" -ForegroundColor White
Write-Host "  [2] Cam day mang LAN hoac ket noi qua dia chi IP mang noi bo" -ForegroundColor White
Write-Host ""

$connChoice = Read-Host "Nhap lua chon cua ban (1 hoac 2, mac dinh la 1)"
if (-not $connChoice) { $connChoice = "1" }
$connChoice = $connChoice.Trim()

if ($connChoice -eq "2") {
    # Che do in qua Mang LAN / IP
    Write-Host ""
    Write-Host "--- CAU HINH IN QUA MANG LAN / IP ---" -ForegroundColor Cyan
    Write-Host "Meo: Tat may in, giu nut FEED va bat nguon de in phieu Self-Test xem IP." -ForegroundColor Gray
    Write-Host ""
    
    $printerIp = Read-Host "Nhap dia chi IP cua may in (Nhan ENTER de dung 192.168.1.3)"
    if ($printerIp) { $printerIp = $printerIp.Trim() }
    if (-not $printerIp) { $printerIp = "192.168.1.3" }

    Write-Host ""
    Write-Host ("Dang kiem tra ping toi IP: " + $printerIp + "...") -ForegroundColor Gray
    $pingOk = Test-Connection -ComputerName $printerIp -Count 2 -Quiet -ErrorAction SilentlyContinue
    if ($pingOk) {
        Write-Host ("[+] PING THANH CONG toi " + $printerIp) -ForegroundColor Green
    } else {
        Write-Host ("[!] Luu y: Chua ping thay IP " + $printerIp + ". Kiem tra lai day mang va nguon may in.") -ForegroundColor Yellow
    }

    Write-Host ("Dang gan cong in mang IP: " + $printerIp + "...") -ForegroundColor Gray
    $portName = "IP_" + $printerIp
    try {
        $existingPort = Get-PrinterPort -Name $portName -ErrorAction SilentlyContinue
        if (-not $existingPort) {
            Add-PrinterPort -Name $portName -PrinterHostAddress $printerIp -PortNumber 9100 -ErrorAction Stop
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
        Write-Host ("[OK] Da ket noi may in toi cong mang: " + $portName) -ForegroundColor Green
    } catch {
        Write-Host ("[X] Khong the tao cong in: " + $_.Exception.Message) -ForegroundColor Red
        if (-not $isAdmin) {
            Write-Host "    -> Ban can chay file .bat bang 'Run as administrator' de cap quyen tao cong!" -ForegroundColor Yellow
        }
    }
} else {
    # Che do in qua Cap USB
    Write-Host ""
    Write-Host "--- CHE DO CAP USB TRUC TIEP ---" -ForegroundColor Cyan
    if ($p -and $p.PortName -like "USB*") {
        Write-Host ("[OK] May in da dang ket noi san qua cong USB: " + $p.PortName) -ForegroundColor Green
    } else {
        # Tim cac cong USB dang co tren may tinh
        $usbPorts = @(Get-PrinterPort | Where-Object { $_.Name -like "USB*" })
        if ($usbPorts.Count -gt 0) {
            $chosenUsb = $usbPorts[0].Name
            Write-Host ("Dang chuyen may in ve cong USB: " + $chosenUsb + "...") -ForegroundColor Gray
            try {
                Set-Printer -Name $printerTargetName -PortName $chosenUsb -ErrorAction Stop
                Write-Host ("[OK] Da ket noi may in toi cong " + $chosenUsb) -ForegroundColor Green
            } catch {
                Write-Host ("[!] Khong the doi cong USB tu dong: " + $_.Exception.Message) -ForegroundColor Yellow
            }
        } else {
            Write-Host "[OK] Giu nguyen cong ket noi hien tai cua may in." -ForegroundColor Green
        }
    }
    Write-Host "[Luu y] May in cam day USB truc tiep se khong bao gio bi loi mat mang!" -ForegroundColor Green
}

Write-Host ""
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host "  BUOC 3: NAP KHO TEM 58x40mm VA HUONG IN CHUAN VAO DRIVER         " -ForegroundColor Cyan
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host ""

# Tim ssdal.exe trong cac thu muc pho bien cua Seagull
$ssdalPaths = @(
    "C:\Program Files\Seagull\Printer Drivers\Packages",
    "C:\Program Files (x86)\Seagull\Printer Drivers\Packages",
    "C:\Seagull",
    "C:\Program Files\Seagull",
    "C:\Program Files (x86)\Seagull"
)

$ssdal = $null
foreach ($path in $ssdalPaths) {
    if (Test-Path $path) {
        $found = Get-ChildItem -Path $path -Filter "ssdal.exe" -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($found) {
            $ssdal = $found
            break
        }
    }
}

$sdsFile = Join-Path $PSScriptRoot "..\driver\xprinter_58x40.sds"

if ($ssdal -and (Test-Path $sdsFile)) {
    Write-Host ("Dang nap cau hinh kho 58x40mm qua cong cu: " + $ssdal.FullName) -ForegroundColor Gray
    Start-Process -FilePath $ssdal.FullName -ArgumentList ("/p `"$printerTargetName`" settings import `"" + $sdsFile + "`"") -NoNewWindow -Wait
    Write-Host "[OK] Da nap preset kho tem 58x40mm va ran tem Gap 3mm thanh cong!" -ForegroundColor Green
} else {
    Write-Host "[!] Khong tim thay cong cu ssdal.exe tu dong. Tiep tuc nap qua PrintTicket..." -ForegroundColor Yellow
}

# Cau hinh Huong in Chuan cho Kho Tem Cuon 58x40 (Portrait)
try {
    $cfg = Get-PrintConfiguration -PrinterName $printerTargetName -ErrorAction Stop
    $pt = $cfg.PrintTicketXML
    if ($pt.Contains('<psf:Option name="psk:Landscape"/>')) {
        $pt = $pt.Replace('<psf:Option name="psk:Landscape"/>', '<psf:Option name="psk:Portrait"/>')
    }
    Set-PrintConfiguration -PrinterName $printerTargetName -PrintTicketXml $pt -ErrorAction SilentlyContinue
    Write-Host ("[OK] Da kiem tra va thiet lap huong in Portrait chuan cho " + $printerTargetName) -ForegroundColor Green
} catch {
    Write-Host "[Luu y] Khong the cap nhat PrintTicket: $($_.Exception.Message)" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host "  BUOC 4: HIEU CHUAN CAM BIEN MAY IN (RAT QUAN TRONG DE KHONG LECH) " -ForegroundColor Cyan
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "(*) NEU MAY IN BI IN DE RAN TEM HOAC CAT NGANG CHU (LOI GAP SENSOR):" -ForegroundColor Yellow
Write-Host "  1. Tat cong tac nguon may in Xprinter XP-365B." -ForegroundColor White
Write-Host "  2. Dung ngon tay nhan va GIU nut [FEED] tren may in." -ForegroundColor White
Write-Host "  3. Bat cong tac nguon (tay van giu chat nut FEED)." -ForegroundColor White
Write-Host "  4. Cho may in phat ra 2 tieng 'BIP BIP' thi buong tay khoi nut FEED ngay." -ForegroundColor White
Write-Host "  5. May in se tu dong day 2 con tem de do chinh xac mep va ran tem 3mm!" -ForegroundColor Green
Write-Host ""

# Kiem tra chan doan thong so .NET PrintDocument
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host "  CHAN DOAN THONG SO KHO IN .NET                                 " -ForegroundColor Cyan
Write-Host "===================================================================" -ForegroundColor Cyan
Add-Type -AssemblyName System.Drawing
$testDoc = New-Object System.Drawing.Printing.PrintDocument
$testDoc.PrinterSettings.PrinterName = $printerTargetName

$foundPaper = $null
foreach ($paper in $testDoc.PrinterSettings.PaperSizes) {
    if (($paper.Width -ge 220 -and $paper.Width -le 235 -and $paper.Height -ge 150 -and $paper.Height -le 165) -or
        ($paper.Width -ge 150 -and $paper.Width -le 165 -and $paper.Height -ge 220 -and $paper.Height -le 235)) {
        $foundPaper = $paper
        break
    }
}
if (-not $foundPaper) {
    foreach ($paper in $testDoc.PrinterSettings.PaperSizes) {
        if ($paper.PaperName -eq "58x40" -or $paper.PaperName -eq "USER") {
            $foundPaper = $paper
            break
        }
    }
}

if ($foundPaper) {
    $testDoc.DefaultPageSettings.PaperSize = $foundPaper
}
if ($testDoc.DefaultPageSettings.PaperSize.Width -gt $testDoc.DefaultPageSettings.PaperSize.Height) {
    $testDoc.DefaultPageSettings.Landscape = $false
} else {
    $testDoc.DefaultPageSettings.Landscape = $true
}

$bW = $testDoc.DefaultPageSettings.Bounds.Width
$bH = $testDoc.DefaultPageSettings.Bounds.Height
Write-Host ("Kho tem nhan dien: " + $testDoc.DefaultPageSettings.PaperSize.PaperName + " (" + $testDoc.DefaultPageSettings.PaperSize.Width + "x" + $testDoc.DefaultPageSettings.PaperSize.Height + ")") -ForegroundColor Gray
Write-Host ("Vung in thuc te (Bounds): " + $bW + " x " + $bH) -ForegroundColor $(if ($bW -eq 228 -and $bH -eq 157) { "Green" } else { "Yellow" })

if ($bW -eq 228 -and $bH -eq 157) {
    Write-Host "[CHUAN 100%] Kho in 58x40mm da can khop tuyet doi!" -ForegroundColor Green
} else {
    Write-Host "[CANH BAO] Kich thuoc in khac 228x157. He thong tu dong can chinh ngang." -ForegroundColor Yellow
}

Write-Host ""
$testChoice = Read-Host "Ban co muon in thu 1 TEM TEST duy nhat ra may in de kiem tra khong? (y/n)"
if ($testChoice -and ($testChoice.Trim().ToLower() -eq "y")) {
    $testPng = Join-Path $PSScriptRoot "..\data_debug\test_sample.png"
    if (-not (Test-Path $testPng)) {
        $bmp = New-Object System.Drawing.Bitmap 219, 151
        $g = [System.Drawing.Graphics]::FromImage($bmp)
        $g.Clear([System.Drawing.Color]::White)
        $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::Black, 2)
        $g.DrawRectangle($pen, 2, 2, 215, 147)
        $fontTitle = New-Object System.Drawing.Font("Arial", 10, [System.Drawing.FontStyle]::Bold)
        $fontSub = New-Object System.Drawing.Font("Arial", 8, [System.Drawing.FontStyle]::Regular)
        $g.DrawString("TEM TEST 58x40MM", $fontTitle, [System.Drawing.Brushes]::Black, 15, 20)
        $g.DrawString("KHO DAI TAI LOI", $fontSub, [System.Drawing.Brushes]::Black, 15, 45)
        $g.DrawString("Can chinh: KHEP KIN 1 TEM", $fontSub, [System.Drawing.Brushes]::Black, 15, 70)
        $g.DrawString("Ngay test: " + (Get-Date -Format "dd/MM/yyyy HH:mm"), $fontSub, [System.Drawing.Brushes]::Black, 15, 95)
        $g.Dispose()
        $bmp.Save($testPng, [System.Drawing.Imaging.ImageFormat]::Png)
        $bmp.Dispose()
    }
    
    Write-Host ("Dang gui 1 tem test ra may in " + $printerTargetName + "...") -ForegroundColor Gray
    $psPrint = Join-Path $PSScriptRoot "print_image.ps1"
    powershell -NoProfile -ExecutionPolicy Bypass -File $psPrint -ImagePath $testPng -PrinterName $printerTargetName -Copies 1 -ShowNumbering 0
    Write-Host "[OK] Da gui lenh in 1 tem test! Hay kiem tra con tem vua ra khoi may in." -ForegroundColor Green
}

Write-Host ""
Write-Host "===================================================================" -ForegroundColor Green
Write-Host "  HOAN TAT THIET LAP CHO MAY TINH NAY!                            " -ForegroundColor Green
Write-Host "  Bay gio ban co the mo 'Mo-Phan-Mem-In-Tem.bat' de in tem.       " -ForegroundColor Green
Write-Host "===================================================================" -ForegroundColor Green
Write-Host ""
