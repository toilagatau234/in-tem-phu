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

# 5. Kiem tra rieng may in tem Xprinter
Add-Line "--- 5. KIEM TRA RIENG MAY IN TEM XPRINTER ---"
$xpList = $printers | Where-Object { 
    $_.Name -like "*Xprinter*" -or $_.Name -like "*XP-*" -or 
    $_.DriverName -like "*Xprinter*" -or $_.DriverName -like "*XP-*" -or 
    $_.Name -like "*Barcode*" -or $_.Name -like "*Label*"
}
if (-not $xpList -or $xpList.Count -eq 0) {
    Add-Line "  [X] KHONG CO MAY IN XPRINTER TRONG HE THONG!"
    Add-Line "      -> Ban can cai dat driver trong thu muc driver/ de tao may in Xprinter."
} else {
    foreach ($xp in $xpList) {
        Add-Line ("  [+] Tim thay: " + $xp.Name + " (Cong: " + $xp.PortName + ")")
        if ($xp.PortName -like "USB*") {
            Add-Line "      -> Loai ket noi: Cap USB truc tiep."
        } elseif ($xp.PortName -like "IP_*") {
            $destIp = $xp.PortName.Substring(3)
            Add-Line ("      -> Loai ket noi: IP Mang (" + $destIp + ")")
            $pingTest = Test-Connection -ComputerName $destIp -Count 2 -Quiet -ErrorAction SilentlyContinue
            Add-Line ("      -> Ket qua Ping toi " + $destIp + ": " + $(if ($pingTest) { "THANH CONG (OK)" } else { "THAT BAI (Khong thay may in)" }))
        }
    }
}
Add-Line ""

# 6. Kiem tra hang doi in Spooler
Add-Line "--- 6. HANG DOI IN (PRINT SPOOLER JOBS) ---"
try {
    $jobs = @(Get-PrintJob -PrinterName "Xprinter XP-365B" -ErrorAction SilentlyContinue)
    if ($jobs -and $jobs.Count -gt 0) {
        Add-Line ("  [!] Canh bao: Co " + $jobs.Count + " lenh in dang bi kẹt trong hang doi!")
        foreach ($j in $jobs) {
            Add-Line ("      - Job ID " + $j.ID + ": " + $j.DocumentName + " (Trang thai: " + $j.JobStatus + ")")
        }
    } else {
        Add-Line "  [OK] Hang doi in trong, khong co lenh bi nghen."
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
