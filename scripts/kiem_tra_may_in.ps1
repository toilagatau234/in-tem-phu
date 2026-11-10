[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host "   CONG CU CHAN DOAN TOAN DIEN MAY IN TEM - KHO DAI TAI LOI       " -ForegroundColor Cyan
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host ""

# 1. Kiem tra quyen Administrator
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if ($isAdmin) {
    Write-Host "[OK] Quyen Administrator: DANG CHAY DUNG QUYEN ADMIN" -ForegroundColor Green
} else {
    Write-Host "[!] Quyen Administrator: DANG CHAY QUYEN THUONG (Chua Run as Administrator)" -ForegroundColor Yellow
    Write-Host "    Meo: Nhap chuot phai vao file .bat chon 'Run as administrator' de sua cai dat he thong." -ForegroundColor Gray
}
Write-Host ""

# 2. Kiem tra Node.js
Write-Host "--- 1. KIEM TRA NODE.JS TRANH LOI IN DIEN THOAI ---" -ForegroundColor Cyan
try {
    $nodeVer = & node -v 2>$null
    if ($nodeVer) {
        Write-Host ("[OK] Node.js da duoc cai dat: " + $nodeVer) -ForegroundColor Green
    } else {
        Write-Host "[X] CHUA CAI NODE.JS tren may tinh nay!" -ForegroundColor Red
        Write-Host "    -> Ban can cai Node.js de chay server in tu dien thoai." -ForegroundColor Yellow
        Write-Host "    -> Tai mien phi tai: https://nodejs.org" -ForegroundColor Gray
    }
} catch {
    Write-Host "[X] Khong the kiem tra Node.js: $($_.Exception.Message)" -ForegroundColor Red
}
Write-Host ""

# 3. Kiem tra Trinh duyet render tem (Chrome hoac Edge)
Write-Host "--- 2. KIEM TRA TRINH DUYET RENDER TEM (CHROME / EDGE) ---" -ForegroundColor Cyan
$browserCandidates = @(
    "C:\Program Files\Google\Chrome\Application\chrome.exe",
    "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    (Join-Path ($env:LOCALAPPDATA) "Google\Chrome\Application\chrome.exe"),
    "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    "C:\Program Files\Microsoft\Edge\Application\msedge.exe"
)
$foundBrowser = $null
foreach ($b in $browserCandidates) {
    if ($b -and (Test-Path $b)) {
        $foundBrowser = $b
        break
    }
}
if ($foundBrowser) {
    Write-Host ("[OK] Trinh duyet render tem san sang: " + $foundBrowser) -ForegroundColor Green
} else {
    Write-Host "[X] Khong tim thay Chrome hoac Edge! May chu khong the render anh tem." -ForegroundColor Red
}
Write-Host ""

# 4. Kiem tra may in trong he thong Windows
Write-Host "--- 3. KIEM TRA MAY IN TRONG HE THONG WINDOWS ---" -ForegroundColor Cyan
$allPrinters = @(Get-CimInstance Win32_Printer -ErrorAction SilentlyContinue)
if (-not $allPrinters -or $allPrinters.Count -eq 0) {
    Write-Host "[X] Khong lay duoc danh sach may in trong Windows." -ForegroundColor Red
} else {
    Write-Host ("Tong so may in da cai: " + $allPrinters.Count) -ForegroundColor Gray
    
    # Tim may in Xprinter
    $xprinters = $allPrinters | Where-Object { 
        $_.Name -like "*Xprinter*" -or $_.Name -like "*XP-*" -or 
        $_.DriverName -like "*Xprinter*" -or $_.DriverName -like "*XP-*" -or 
        $_.Name -like "*Barcode*" -or $_.Name -like "*Label*"
    }

    if (-not $xprinters -or $xprinters.Count -eq 0) {
        Write-Host ""
        Write-Host "[X] NGUYEN NHAN CHINH: CHUA CAI DRIVER XPRINTER TRONG WINDOWS!" -ForegroundColor Red
        Write-Host "    -> He thong chua tim thay bat ky may in nao ten Xprinter / XP-365B." -ForegroundColor Yellow
        Write-Host "    -> HUONG DAN KHAC PHUC:" -ForegroundColor Yellow
        Write-Host "       1. Chay file 'Cau-Hinh-May-In-Xprinter.bat' (Chon 'Run as administrator')" -ForegroundColor White
        Write-Host "       2. Cai dat Driver theo huong dan tren man hinh Seagull." -ForegroundColor White
    } else {
        foreach ($xp in $xprinters) {
            Write-Host ""
            Write-Host ("  [+] May in tem tim thay: " + $xp.Name) -ForegroundColor Green
            Write-Host ("      - Driver       : " + $xp.DriverName) -ForegroundColor Gray
            Write-Host ("      - Cong ket noi : " + $xp.PortName) -ForegroundColor Yellow
            Write-Host ("      - Mac dinh     : " + $xp.Default) -ForegroundColor Gray
            
            # Kiem tra cong ket noi
            $port = $xp.PortName
            if ($port -like "USB*") {
                Write-Host "      -> KET NOI: Cap USB truc tiep." -ForegroundColor Cyan
                Write-Host "         Luu y: May in cam day USB thi KHONG duoc chay Doi-IP-May-In.bat!" -ForegroundColor Cyan
            } elseif ($port -like "IP_*") {
                $targetIp = $port.Substring(3)
                Write-Host ("      -> KET NOI: Mang LAN / IP (" + $targetIp + ")") -ForegroundColor Cyan
                Write-Host ("         Dang ping thu toi IP " + $targetIp + "...") -ForegroundColor Gray
                $pingRes = Test-Connection -ComputerName $targetIp -Count 2 -Quiet -ErrorAction SilentlyContinue
                if ($pingRes) {
                    Write-Host ("         [OK] PING THANH CONG toi IP " + $targetIp + "! Duong truyen mang tot.") -ForegroundColor Green
                } else {
                    Write-Host ("         [X] PING THAT BAI toi IP " + $targetIp + "!") -ForegroundColor Red
                    Write-Host "             NGUYEN NHAN: May in dang tat nguon, hoac rut day mang, hoac sai IP!" -ForegroundColor Yellow
                    Write-Host "             Hay tat may in -> Giu nut FEED -> Bat nguon de in phieu xem IP dung." -ForegroundColor Yellow
                }
            } else {
                Write-Host ("      -> Cong ket noi khac: " + $port) -ForegroundColor Gray
            }
        }
    }
}
Write-Host ""

# 5. Kiem tra lenh in dang bi nghen (Print Queue / Spooler)
Write-Host "--- 4. KIEM TRA HANG DOI IN (PRINT SPOOLER) ---" -ForegroundColor Cyan
try {
    $stuckJobs = @(Get-PrintJob -PrinterName "Xprinter XP-365B" -ErrorAction SilentlyContinue)
    if ($stuckJobs -and $stuckJobs.Count -gt 0) {
        Write-Host ("[!] CANH BAO: Co " + $stuckJobs.Count + " lenh in dang bi ket/cho trong hang doi!") -ForegroundColor Yellow
        Write-Host "    -> Neu may in bi loi truoc do, cac lenh cu co the lam tac may in." -ForegroundColor Yellow
        $clearAns = Read-Host "    Ban co muon xoa sach cac lenh in bi ket nay khong? (y/n)"
        if ($clearAns -and $clearAns.Trim().ToLower() -eq "y") {
            foreach ($j in $stuckJobs) {
                Remove-PrintJob -PrinterName "Xprinter XP-365B" -ID $j.ID -ErrorAction SilentlyContinue
            }
            Write-Host "    [OK] Da xoa sach hang doi in cu!" -ForegroundColor Green
        }
    } else {
        Write-Host "[OK] Hang doi in trong, khong co lenh bi ket." -ForegroundColor Green
    }
} catch {
    Write-Host "[Luu y] Khong kiem tra duoc hang doi in: $($_.Exception.Message)" -ForegroundColor Gray
}
Write-Host ""

# 6. Tuy chon in thu 1 tem test de kiem tra thuc te
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host "  TEST THUC TE: IN 1 TEM TEST DUY NHAT (Khong lang phi giay)      " -ForegroundColor Cyan
Write-Host "===================================================================" -ForegroundColor Cyan
$testChoice = Read-Host "Ban co muon in thu 1 TEM TEST ra may in ngay bay gio khong? (y/n)"
if ($testChoice -and ($testChoice.Trim().ToLower() -eq "y")) {
    $psPrint = Join-Path $PSScriptRoot "print_image.ps1"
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
        $g.DrawString("Ket noi: CHAN DOAN OK", $fontSub, [System.Drawing.Brushes]::Black, 15, 70)
        $g.DrawString("Thoi gian: " + (Get-Date -Format "dd/MM/yyyy HH:mm"), $fontSub, [System.Drawing.Brushes]::Black, 15, 95)
        $g.Dispose()
        $bmp.Save($testPng, [System.Drawing.Imaging.ImageFormat]::Png)
        $bmp.Dispose()
    }

    # Tim ten may in thuc te de in
    $targetName = "Xprinter XP-365B"
    if ($xprinters -and $xprinters.Count -gt 0) {
        $targetName = $xprinters[0].Name
    }

    Write-Host ("Dang gui lenh in 1 tem thu toi: " + $targetName + "...") -ForegroundColor Gray
    try {
        powershell -NoProfile -ExecutionPolicy Bypass -File $psPrint -ImagePath $testPng -PrinterName $targetName -Copies 1 -ShowNumbering 0
        Write-Host ""
        Write-Host "[OK] Lenh in da duoc gui vao may in! Hay kiem tra xem tem co chay ra khong." -ForegroundColor Green
    } catch {
        Write-Host ("[X] Loi khi gui lenh in: " + $_.Exception.Message) -ForegroundColor Red
    }
}

Write-Host ""
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host "                     HOAN TAT CHAN DOAN                            " -ForegroundColor Cyan
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host ""
