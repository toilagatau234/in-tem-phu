[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host "   CONG CU CHAN DOAN TOAN DIEN 2 MAY IN TEM (XPRINTER + KPOS)     " -ForegroundColor Cyan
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

# 3b. Tu dong nhan dien KPOS qua USB neu dang cam
$setupUsb = Join-Path $PSScriptRoot "setup_kpos_usb.ps1"
if (Test-Path $setupUsb) {
    & $setupUsb -Silent | Out-Null
}

# Lay IP hien tai cua may tinh de canh bao neu khac dai mang voi may in (VD: 192.168.123.1 vs 192.168.1.x)
$localSubnets = @(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.InterfaceAlias -notlike "*Loopback*" -and $_.IPAddress -notlike "169.254*" } | ForEach-Object { $_.IPAddress })

# 4. Kiem tra may in trong he thong Windows
Write-Host "--- 3. KIEM TRA MAY IN TEM CUON (XPRINTER XP-365B & KPOS 365B) ---" -ForegroundColor Cyan
$allPrinters = @(Get-CimInstance Win32_Printer -ErrorAction SilentlyContinue)
$xprinters = @()

if (-not $allPrinters -or $allPrinters.Count -eq 0) {
    Write-Host "[X] Khong lay duoc danh sach may in trong Windows." -ForegroundColor Red
} else {
    Write-Host ("Tong so may in da cai: " + $allPrinters.Count) -ForegroundColor Gray

    $rollPattern = "Xprinter|XP-|KPOS|4BARCODE|3B-365|365B|iPOS|Barcode|Label|Thermal"
    $xprinters = @($allPrinters | Where-Object {
        $_.Name -match $rollPattern -or $_.DriverName -match $rollPattern
    } | Sort-Object { if ($_.Name -match "Xprinter|XP-365") { 0 } else { 1 } }, Name)

    if (-not $xprinters -or $xprinters.Count -eq 0) {
        Write-Host ""
        Write-Host "[X] NGUYEN NHAN CHINH: CHUA CAI DRIVER MAY IN TEM TRONG WINDOWS!" -ForegroundColor Red
        Write-Host "    -> He thong chua tim thay Xprinter XP-365B hay KPOS 365B." -ForegroundColor Yellow
        Write-Host "    -> HUONG DAN KHAC PHUC:" -ForegroundColor Yellow
        Write-Host "       1. Chay file '3-Cau-Hinh-May-In-Xprinter.bat' (Chon 'Run as administrator')" -ForegroundColor White
        Write-Host "       2. Cai dat Driver theo huong dan tren man hinh Seagull." -ForegroundColor White
    } else {
        foreach ($xp in $xprinters) {
            $roleLabel = if ($xp.Name -match "Xprinter|XP-365") { "MAY CHINH / DU PHONG MAC DINH" } else { "MAY SONG SONG" }
            Write-Host ""
            Write-Host ("  [+] May in tem tim thay: " + $xp.Name + " [" + $roleLabel + "]") -ForegroundColor Green
            Write-Host ("      - Driver       : " + $xp.DriverName) -ForegroundColor Gray
            Write-Host ("      - Cong ket noi : " + $xp.PortName) -ForegroundColor Yellow
            Write-Host ("      - WorkOffline  : " + $xp.WorkOffline) -ForegroundColor Gray

            $port = [string]$xp.PortName
            $xp | Add-Member -NotePropertyName "_LiveStatus" -NotePropertyValue "CHUA RO" -Force
            if ($port -like "USB*") {
                Write-Host "      -> KET NOI: Cap USB truc tiep." -ForegroundColor Cyan
                $usbActive = @(Get-CimInstance Win32_PnPEntity -Filter "PNPDeviceID LIKE 'USBPRINT%'" -ErrorAction SilentlyContinue | Where-Object { $_.Status -eq "OK" -and $_.PNPDeviceID -match ($port + "$") })
                if ($usbActive.Count -gt 0) {
                    $xp._LiveStatus = "ONLINE (USB)"
                    Write-Host ("         [OK] Thiet bi USB dang bat nguon va ket noi tot (" + $usbActive[0].Name + ").") -ForegroundColor Green
                } else {
                    $xp._LiveStatus = "OFFLINE (USB chua cam/tat nguon)"
                    Write-Host ("         [!] Chua thay thiet bi USB bat nguon tai cong " + $port + ".") -ForegroundColor Yellow
                }
            } elseif ($port -like "IP_*") {
                $targetIp = $port.Substring(3)
                Write-Host ("      -> KET NOI: Mang LAN / Ethernet (" + $targetIp + ")") -ForegroundColor Cyan
                Write-Host ("         Dang kiem tra ping va cong in 9100 toi " + $targetIp + "...") -ForegroundColor Gray
                $pingRes = Test-Connection -ComputerName $targetIp -Count 2 -Quiet -ErrorAction SilentlyContinue
                $tcpOk = $false
                try {
                    $client = New-Object System.Net.Sockets.TcpClient
                    $iar = $client.BeginConnect($targetIp, 9100, $null, $null)
                    if ($iar.AsyncWaitHandle.WaitOne(800, $false) -and $client.Connected) {
                        $tcpOk = $true
                    }
                    $client.Close()
                } catch {}

                if ($tcpOk) {
                    $xp._LiveStatus = "ONLINE (LAN 9100)"
                    Write-Host ("         [OK] KET NOI THANH CONG toi " + $targetIp + ":9100 (Ping=" + $pingRes + ")!") -ForegroundColor Green
                } elseif ($pingRes) {
                    $xp._LiveStatus = "CHUA SAN SANG (9100 dong)"
                    Write-Host ("         [!] Ping OK nhung cong 9100 khong phan hoi tai " + $targetIp + "!") -ForegroundColor Yellow
                } else {
                    $xp._LiveStatus = "OFFLINE (Mat ket noi IP)"
                    Write-Host ("         [X] KHONG KET NOI DUOC toi IP " + $targetIp + "!") -ForegroundColor Red
                    Write-Host "             NGUYEN NHAN: May in dang tat nguon, dut day mang, hoac khac dai mang!" -ForegroundColor Yellow
                    if ($localSubnets.Count -gt 0) {
                        $ipPrefix = ($targetIp.Split(".")[0..2] -join ".")
                        $sameSubnet = $localSubnets | Where-Object { $_ -like ($ipPrefix + ".*") }
                        if (-not $sameSubnet) {
                            Write-Host ("             [LUU Y] IP may tinh hien tai la (" + ($localSubnets -join ", ") + "), khac dai mang voi " + $targetIp + "!") -ForegroundColor Yellow
                        }
                    }
                }
            } else {
                $xp._LiveStatus = "KHAC (" + $port + ")"
                Write-Host ("      -> Cong ket noi khac: " + $port) -ForegroundColor Gray
            }
        }

        Write-Host ""
        Write-Host "  --- BANG TOM TAT TRANG THAI 2 MAY ---" -ForegroundColor Cyan
        foreach ($xp in $xprinters) {
            $color = if ($xp._LiveStatus -like "ONLINE*") { "Green" } else { "Yellow" }
            Write-Host ("  * {0,-22} | {1,-18} | {2}" -f $xp.Name, $xp.PortName, $xp._LiveStatus) -ForegroundColor $color
        }
    }
}
Write-Host ""

# 4b. Kiem tra trang thai Server Node.js neu dang chay
Write-Host "--- 3B. KIEM TRA TRAM IN NODE.JS (CONG 3000) ---" -ForegroundColor Cyan
try {
    $apiRes = Invoke-RestMethod -Uri "http://127.0.0.1:3000/api/printers" -TimeoutSec 3 -ErrorAction Stop
    $readyNames = @($apiRes.readyRollPrinters)
    Write-Host ("[OK] Server dang chay! May tem cuon san sang: " + $(if ($readyNames.Count -gt 0) { $readyNames -join ", " } else { "Chua co may nao online" })) -ForegroundColor Green
} catch {
    Write-Host "[*] Server Node.js chua chay (mo '1-Khoi-Dong-Tram-In.bat' khi su dung)." -ForegroundColor Gray
}
Write-Host ""

# 5. Kiem tra lenh in dang bi nghen (Print Queue / Spooler) cho CA 2 MAY
Write-Host "--- 4. KIEM TRA HANG DOI IN (PRINT SPOOLER) ---" -ForegroundColor Cyan
try {
    $allStuckJobs = @()
    foreach ($xp in $xprinters) {
        $jobs = @(Get-PrintJob -PrinterName $xp.Name -ErrorAction SilentlyContinue)
        if ($jobs.Count -gt 0) {
            $allStuckJobs += $jobs
            Write-Host ("[!] CANH BAO: May '" + $xp.Name + "' co " + $jobs.Count + " lenh dang bi ket!") -ForegroundColor Yellow
        }
    }
    if ($allStuckJobs.Count -gt 0) {
        $clearAns = Read-Host "    Ban co muon xoa sach cac lenh in bi ket tren tat ca may in khong? (y/n)"
        if ($clearAns -and $clearAns.Trim().ToLower() -eq "y") {
            foreach ($xp in $xprinters) {
                Get-PrintJob -PrinterName $xp.Name -ErrorAction SilentlyContinue | Remove-PrintJob -ErrorAction SilentlyContinue
            }
            Write-Host "    [OK] Da xoa sach hang doi in cu!" -ForegroundColor Green
        }
    } else {
        Write-Host "[OK] Hang doi in cua tat ca may tem deu trong, khong co lenh bi ket." -ForegroundColor Green
    }
} catch {
    Write-Host "[Luu y] Khong kiem tra duoc hang doi in: $($_.Exception.Message)" -ForegroundColor Gray
}
Write-Host ""

# 6. Tuy chon in thu 1 tem test tren CA 2 MAY hoac tung may
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host "  TEST THUC TE: IN 1 TEM TEST (XPRINTER + KPOS)                    " -ForegroundColor Cyan
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host "  [1] In 1 tem test CA 2 MAY (Xprinter + KPOS)  [Hoac go y]" -ForegroundColor Green
Write-Host "  [2] Chi in 1 tem test may Xprinter" -ForegroundColor White
Write-Host "  [3] Chi in 1 tem test may KPOS" -ForegroundColor White
Write-Host "  [0] Bo qua khong in test" -ForegroundColor Gray
$testChoice = Read-Host "Nhap lua chon cua ban (1/2/3/0)"
if ($testChoice) { $testChoice = $testChoice.Trim().ToLower() }
if ($testChoice -eq "y" -or $testChoice -eq "1" -or $testChoice -eq "2" -or $testChoice -eq "3") {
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

    $targetsToTest = @($xprinters)
    if ($testChoice -eq "2") {
        $targetsToTest = @($xprinters | Where-Object { $_.Name -match "Xprinter|XP-365" })
    } elseif ($testChoice -eq "3") {
        $targetsToTest = @($xprinters | Where-Object { $_.Name -match "KPOS|4BARCODE|3B-365" })
    }

    if (-not $targetsToTest -or $targetsToTest.Count -eq 0) {
        Write-Host "[X] Khong tim thay may in tem phu hop de test!" -ForegroundColor Red
    } else {
        Write-Host ("Dang gui 1 tem test cho " + $targetsToTest.Count + " may in:") -ForegroundColor Cyan
        foreach ($xp in $targetsToTest) {
            $tName = $xp.Name
            Write-Host ""
            Write-Host ("-> Dang gui 1 tem test toi: " + $tName + " (" + $xp.PortName + ")...") -ForegroundColor Gray
            try {
                $out = powershell -NoProfile -ExecutionPolicy Bypass -File $psPrint -ImagePath $testPng -PrinterName $tName -Copies 1 -ShowNumbering 0 -PaperMode "roll58x40" 2>&1
                if ($LASTEXITCODE -eq 0) {
                    Write-Host ("   [OK] Da gui lenh in thanh cong toi '" + $tName + "'! (" + ($out | Select-Object -Last 1) + ")") -ForegroundColor Green
                } else {
                    Write-Host ("   [X] Loi khi in toi '" + $tName + "': " + ($out -join " ")) -ForegroundColor Red
                }
            } catch {
                Write-Host ("   [X] Loi khi gui lenh in toi '" + $tName + "': " + $_.Exception.Message) -ForegroundColor Red
            }
        }
        if ($testChoice -in @("y","1") -and $xprinters.Count -lt 2) {
            Write-Host ""
            Write-Host "[LUU Y] Moi phat hien 1 may in tem! Neu chua thay may thu 2, hay chay '3-Cau-Hinh-May-In-Xprinter.bat' de cau hinh them." -ForegroundColor Yellow
        }
    }
}

Write-Host ""
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host "                     HOAN TAT CHAN DOAN                            " -ForegroundColor Cyan
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host ""
