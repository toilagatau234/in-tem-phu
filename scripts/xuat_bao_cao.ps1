[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$outPath = Join-Path $PSScriptRoot "..\BAO-CAO-MAY-KHO.txt"

$report = New-Object System.Collections.Generic.List[string]

function Add-Line($msg) {
    $report.Add($msg)
    Write-Host $msg
}

Add-Line "==================================================================="
Add-Line "         BAO CAO TOAN DIEN MAY KHO - HE THONG IN TEM PHU         "
Add-Line ("         Thoi gian tao: " + (Get-Date -Format "dd/MM/yyyy HH:mm:ss"))
Add-Line "==================================================================="
Add-Line ""

# 1. Thong tin may tinh & he dieu hanh
Add-Line "--- 1. THONG TIN MAY TINH ---"
Add-Line ("Ten may (ComputerName) : " + $env:COMPUTERNAME)
Add-Line ("Nguoi dung (Username)  : " + $env:USERNAME)
$osInfo = Get-CimInstance Win32_OperatingSystem -ErrorAction SilentlyContinue
if ($osInfo) {
    Add-Line ("He dieu hanh           : " + $osInfo.Caption + " (" + $osInfo.OSArchitecture + ")")
    Add-Line ("Phien ban build        : " + $osInfo.Version)
}
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
Add-Line ("Quyen chay hien tai    : " + $(if ($isAdmin) { "Administrator (OK)" } else { "User thuong (Chua Run as Admin)" }))
Add-Line ""

# 2. Thong tin mang & IP
Add-Line "--- 2. THONG TIN MANG NOI BO (IP) ---"
$netIps = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.InterfaceAlias -notlike "*Loopback*" -and $_.IPAddress -notlike "169.254*" }
foreach ($n in $netIps) {
    Add-Line ("  Interface: " + $n.InterfaceAlias + " | IP: " + $n.IPAddress)
}
Add-Line ""

# 3. Kiem tra Node.js & Trinh duyet
Add-Line "--- 3. NODE.JS & TRINH DUYET RENDER ---"
try {
    $nVer = & node -v 2>$null
    Add-Line ("  Node.js: " + $(if ($nVer) { $nVer } else { "CHUA CAI DAT" }))
} catch {
    Add-Line "  Node.js: CHUA CAI DAT"
}

$browserCandidates = @(
    "C:\Program Files\Google\Chrome\Application\chrome.exe",
    "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    (Join-Path ($env:LOCALAPPDATA) "Google\Chrome\Application\chrome.exe"),
    "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    "C:\Program Files\Microsoft\Edge\Application\msedge.exe"
)
$foundB = "KHONG TIM THAY"
foreach ($b in $browserCandidates) {
    if ($b -and (Test-Path $b)) { $foundB = $b; break }
}
Add-Line ("  Trinh duyet render: " + $foundB)
Add-Line ""

# 4. Danh sach tat ca may in trong he thong
Add-Line "--- 4. DANH SACH MAY IN DA CAI TRONG WINDOWS ---"
$printers = @(Get-CimInstance Win32_Printer -ErrorAction SilentlyContinue)
if (-not $printers -or $printers.Count -eq 0) {
    Add-Line "  [CANH BAO] Khong tim thay may in nao!"
} else {
    foreach ($p in $printers) {
        Add-Line ("  * May in : " + $p.Name)
        Add-Line ("    Driver : " + $p.DriverName)
        Add-Line ("    Cong   : " + $p.PortName)
        Add-Line ("    Default: " + $p.Default)
        Add-Line ("    Status : " + $p.Status)
        Add-Line "    -------------------------------------------------"
    }
}
Add-Line ""

# 5. Kiem tra rieng may in tem cuon (Xprinter XP-365B & KPOS 365B)
Add-Line "--- 5. KIEM TRA MAY IN TEM CUON (XPRINTER + KPOS 365B) ---"
$rollPattern = "Xprinter|XP-|KPOS|4BARCODE|3B-365|365B|iPOS|Barcode|Label|Thermal"
$xpList = @($printers | Where-Object {
    $_.Name -match $rollPattern -or $_.DriverName -match $rollPattern
})
if (-not $xpList -or $xpList.Count -eq 0) {
    Add-Line "  [X] KHONG CO MAY IN TEM CUON TRONG HE THONG!"
    Add-Line "      -> Ban can chay 'tien-ich/3-Cau-Hinh-May-In-Xprinter.bat' de cai dat driver."
} else {
    foreach ($xp in $xpList) {
        Add-Line ("  [+] Tim thay: " + $xp.Name + " (Cong: " + $xp.PortName + ", WorkOffline: " + $xp.WorkOffline + ")")
        if ($xp.PortName -like "USB*") {
            Add-Line "      -> Loai ket noi: Cap USB truc tiep."
            $usbActive = @(Get-CimInstance Win32_PnPEntity -Filter "PNPDeviceID LIKE 'USBPRINT%'" -ErrorAction SilentlyContinue | Where-Object { $_.Status -eq "OK" -and $_.PNPDeviceID -match ($xp.PortName + "$") })
            Add-Line ("      -> Trang thai USB PnP: " + $(if ($usbActive.Count -gt 0) { "DA CAM VA BAT NGUON (" + $usbActive[0].Name + ")" } else { "CHUA THAY THIET BI USB" }))
        } elseif ($xp.PortName -like "IP_*") {
            $destIp = $xp.PortName.Substring(3)
            Add-Line ("      -> Loai ket noi: IP Mang (" + $destIp + ")")
            $pingTest = Test-Connection -ComputerName $destIp -Count 2 -Quiet -ErrorAction SilentlyContinue
            $tcpOk = $false
            try {
                $cli = New-Object System.Net.Sockets.TcpClient
                $iar = $cli.BeginConnect($destIp, 9100, $null, $null)
                if ($iar.AsyncWaitHandle.WaitOne(800, $false) -and $cli.Connected) { $tcpOk = $true }
                $cli.Close()
            } catch {}
            Add-Line ("      -> Ping " + $destIp + ": " + $(if ($pingTest) { "OK" } else { "THAT BAI" }) + " | Cong 9100: " + $(if ($tcpOk) { "SAN SANG" } else { "KHONG PHAN HOI" }))
        }
    }
}
Add-Line ""

# 6. Kiem tra hang doi in Spooler cho tat ca may tem cuon
Add-Line "--- 6. HANG DOI IN (PRINT SPOOLER JOBS) ---"
try {
    $totalStuck = 0
    foreach ($xp in $xpList) {
        $jobs = @(Get-PrintJob -PrinterName $xp.Name -ErrorAction SilentlyContinue)
        if ($jobs -and $jobs.Count -gt 0) {
            $totalStuck += $jobs.Count
            Add-Line ("  [!] May '" + $xp.Name + "' co " + $jobs.Count + " lenh in dang bi ket!")
            foreach ($j in $jobs) {
                Add-Line ("      - Job ID " + $j.ID + ": " + $j.DocumentName + " (Trang thai: " + $j.JobStatus + ")")
            }
        }
    }
    if ($totalStuck -eq 0) {
        Add-Line "  [OK] Hang doi in cua tat ca may tem deu trong, khong co lenh bi nghen."
    }
} catch {
    Add-Line ("  Luu y kiem tra spooler: " + $_.Exception.Message)
}
Add-Line ""

Add-Line "==================================================================="
Add-Line "                      KET THUC BAO CAO                            "
Add-Line "==================================================================="

# Ghi ra file
[System.IO.File]::WriteAllLines($outPath, $report, [System.Text.Encoding]::UTF8)

Write-Host ""
Write-Host ("[OK] Da xuat bao cao vao file: " + $outPath) -ForegroundColor Green
Write-Host "Dang mo file bao cao trong Notepad..." -ForegroundColor Gray
Start-Process notepad.exe -ArgumentList "`"$outPath`""
