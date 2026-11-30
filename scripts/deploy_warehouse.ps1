param(
    [string]$AppDir = "",
    [int]$Port = 3000,
    [int]$DryRun = 0
)

$ErrorActionPreference = "Stop"

if (-not $AppDir) {
    $AppDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
}

Write-Host "==================================================================="
Write-Host "  AUTO DEPLOY IN-TEM-PHU TREN MAY KHO"
Write-Host "  Thu muc muc tieu: $AppDir"
Write-Host "==================================================================="

if (-not (Test-Path (Join-Path $AppDir "server.js"))) {
    throw "Khong tim thay server.js trong thu muc: $AppDir"
}

if ($DryRun -eq 1) {
    Write-Host "[DRY-RUN] Kiem tra thu muc va cu phap thanh cong."
    exit 0
}

Push-Location $AppDir
try {
    $resolvedAppDir = (Resolve-Path $AppDir).Path
    $gitSafeDir = $resolvedAppDir -replace '\\', '/'
    Write-Host "[1/4] Dang cap nhat ma nguon tu origin/main (giu nguyen data/, logs/, kiotviet.env)..."
    git -c "safe.directory=$gitSafeDir" -c "safe.directory=*" fetch https://github.com/toilagatau234/in-tem-phu.git main
    if ($LASTEXITCODE -ne 0) {
        throw "git fetch origin main that bai"
    }
    git -c "safe.directory=$gitSafeDir" -c "safe.directory=*" reset --hard FETCH_HEAD
    if ($LASTEXITCODE -ne 0) {
        throw "git reset --hard FETCH_HEAD that bai"
    }
} finally {
    Pop-Location
}

Write-Host "[2/4] Dang dung tien trinh server.js cu tren cong $Port..."
$listening = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
foreach ($conn in $listening) {
    if ($conn.OwningProcess -gt 0) {
        try {
            Stop-Process -Id $conn.OwningProcess -Force -ErrorAction SilentlyContinue
        } catch {}
    }
}

$nodeProcs = Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" -ErrorAction SilentlyContinue
foreach ($proc in $nodeProcs) {
    if ($proc.CommandLine -and $proc.CommandLine -like "*server.js*") {
        try {
            Stop-Process -Id $proc.ProcessId -Force -ErrorAction SilentlyContinue
        } catch {}
    }
}
Start-Sleep -Milliseconds 800

Write-Host "[3/4] Dang khoi dong lai server.js..."
$taskName = "InTemPhuTramIn"
$hasTask = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
if ($hasTask) {
    Start-ScheduledTask -TaskName $taskName
} else {
    $serverJs = Join-Path $AppDir "server.js"
    Start-Process -FilePath "node" -ArgumentList "`"$serverJs`"" -WorkingDirectory $AppDir -WindowStyle Hidden
}

Write-Host "[4/4] Dang kiem tra suc khoe server (/api/health)..."
$healthy = $false
for ($i = 0; $i -lt 15; $i++) {
    Start-Sleep -Milliseconds 600
    try {
        $resp = Invoke-RestMethod -Uri "http://127.0.0.1:$Port/api/health" -TimeoutSec 3
        if ($resp -and $resp.ok -eq $true) {
            $healthy = $true
            break
        }
    } catch {}
}

if (-not $healthy) {
    throw "Server khong phan hoi tren cong $Port sau khi khoi dong lai."
}

Write-Host "[OK] Da cap nhat va khoi dong lai Tram In Kho thanh cong!"
