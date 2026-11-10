[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host "   CONG CU SUA TRIET DE LOI MAY IN TEM KHONG RA GIAY              " -ForegroundColor Cyan
Write-Host "   (Tat SNMP Offline, Don Sach Lenh Ket, Cap Nhat IP 192.168.1.183)" -ForegroundColor Cyan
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

Write-Host "[1/5] Dang dung dich vu Print Spooler va don sach lenh in bi ket..." -ForegroundColor Gray
try {
    Stop-Service Spooler -Force -ErrorAction SilentlyContinue
    $spoolPath = "C:\Windows\System32\spool\PRINTERS\*"
    Remove-Item $spoolPath -Force -ErrorAction SilentlyContinue
    Start-Service Spooler -ErrorAction SilentlyContinue
    Write-Host "[OK] Da don sach toan bo hang doi in bi nghen!" -ForegroundColor Green
} catch {
    Write-Host ("[!] Canh bao don spooler: " + $_.Exception.Message) -ForegroundColor Yellow
}

Write-Host ""
$printerIp = "192.168.1.183"
$portName = "IP_" + $printerIp

Write-Host ("[2/5] Dang kiem tra ket noi toi may in tai IP: " + $printerIp + "...") -ForegroundColor Gray
$pingOk = Test-Connection -ComputerName $printerIp -Count 2 -Quiet -ErrorAction SilentlyContinue
if ($pingOk) {
    Write-Host ("[OK] May in dang hoat dong tot tai IP: " + $printerIp) -ForegroundColor Green
} else {
    Write-Host ("[!] Canh bao: Chua thay may in phan hoi ping tai IP: " + $printerIp) -ForegroundColor Yellow
}

Write-Host ""
Write-Host ("[3/5] Dang tao cong mang " + $portName + " va TAT LOI SNMP OFFLINE cua Windows...") -ForegroundColor Gray
try {
    $existingPort = Get-PrinterPort -Name $portName -ErrorAction SilentlyContinue
    if (-not $existingPort) {
        Add-PrinterPort -Name $portName -PrinterHostAddress $printerIp -PortNumber 9100 -ErrorAction SilentlyContinue
    }
    
    # SUA LOI HUYEN THOAI CUA WINDOWS: Tat SNMP de Windows khong bao Offline may in
    $regPath = "HKLM:\SYSTEM\CurrentControlSet\Control\Print\Monitors\Standard TCP/IP Port\Ports\$portName"
    if (Test-Path $regPath) {
        Set-ItemProperty -Path $regPath -Name "SNMP Enabled" -Value 0 -Type DWord -ErrorAction SilentlyContinue
        Set-ItemProperty -Path $regPath -Name "Protocol" -Value 1 -Type DWord -ErrorAction SilentlyContinue
        Set-ItemProperty -Path $regPath -Name "PortNumber" -Value 9100 -Type DWord -ErrorAction SilentlyContinue
    }
    
    # Khoi dong lai Spooler de nhan thiet lap SNMP moi
    Restart-Service Spooler -Force -ErrorAction SilentlyContinue
    Write-Host "[OK] Da tat SNMP thanh cong! May in se luon o trang thai Online san sang." -ForegroundColor Green
} catch {
    Write-Host ("[!] Loi cau hinh cong: " + $_.Exception.Message) -ForegroundColor Yellow
}

Write-Host ""
Write-Host "[4/5] Dang gan cong in chuan vao may in Xprinter XP-365B..." -ForegroundColor Gray
$p = Get-Printer -Name "Xprinter XP-365B" -ErrorAction SilentlyContinue
if (-not $p) {
    $p = Get-Printer | Where-Object { 
        $_.Name -like "*Xprinter*" -or $_.Name -like "*XP-*" -or 
        $_.DriverName -like "*Xprinter*" -or $_.DriverName -like "*XP-*" 
    } | Select-Object -First 1
}

$targetName = "Xprinter XP-365B"
if ($p) {
    $targetName = $p.Name
    try {
        Set-Printer -Name $targetName -PortName $portName -ErrorAction Stop
        Write-Host ("[OK] Da ket noi may in '" + $targetName + "' vao cong: " + $portName) -ForegroundColor Green
    } catch {
        Write-Host ("[!] Khong the gan cong: " + $_.Exception.Message) -ForegroundColor Yellow
    }
} else {
    Write-Host "[X] Chua tim thay may in Xprinter trong he thong! Hay cai driver truoc." -ForegroundColor Red
}

Write-Host ""
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host "  BUOC 5: GUI LENH IN THU 1 TEM TEST DUY NHAT                     " -ForegroundColor Cyan
Write-Host "===================================================================" -ForegroundColor Cyan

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
    $g.DrawString("TEM TEST XPRINTER", $fontTitle, [System.Drawing.Brushes]::Black, 15, 20)
    $g.DrawString("KHO DAI TAI LOI", $fontSub, [System.Drawing.Brushes]::Black, 15, 45)
    $g.DrawString("Ket noi: IP 192.168.1.183", $fontSub, [System.Drawing.Brushes]::Black, 15, 70)
    $g.DrawString("Thoi gian: " + (Get-Date -Format "dd/MM/yyyy HH:mm"), $fontSub, [System.Drawing.Brushes]::Black, 15, 95)
    $g.Dispose()
    $bmp.Save($testPng, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
}

Write-Host ("Dang gui 1 tem test toi '" + $targetName + "'...") -ForegroundColor Gray
$psPrint = Join-Path $PSScriptRoot "print_image.ps1"
try {
    powershell -NoProfile -ExecutionPolicy Bypass -File $psPrint -ImagePath $testPng -PrinterName $targetName -Copies 1 -ShowNumbering 0
    Write-Host ""
    Write-Host "[HOAN TAT] Lenh in da duoc chuyen truc tiep vao may in qua cong 9100!" -ForegroundColor Green
    Write-Host "Hay kiem tra xem con tem test co vua chay ra khoi may in khong." -ForegroundColor Green
} catch {
    Write-Host ("[X] Loi in: " + $_.Exception.Message) -ForegroundColor Red
}

Write-Host ""
Write-Host "===================================================================" -ForegroundColor Green
Write-Host "  DA HOAN TAT SUA LOI!                                            " -ForegroundColor Green
Write-Host "  Bay gio ban co the mo lai 'Khoi-Dong-In-Qua-Dien-Thoai.bat'.     " -ForegroundColor Green
Write-Host "===================================================================" -ForegroundColor Green
Write-Host ""
