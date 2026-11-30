param(
    [string]$AppDir = ""
)

$ErrorActionPreference = "Stop"

if (-not $AppDir) {
    $AppDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
}

Write-Host "==================================================================="
Write-Host "  CAI DAT AUTO-START & GITHUB ACTIONS RUNNER CHO MAY KHO"
Write-Host "==================================================================="
Write-Host ""
Write-Host "Thu muc phan mem: $AppDir"
Write-Host ""

Write-Host "[1/3] Dang luu bien moi truong IN_TEM_PHU_DIR..."
[Environment]::SetEnvironmentVariable("IN_TEM_PHU_DIR", $AppDir, "User")
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if ($isAdmin) {
    [Environment]::SetEnvironmentVariable("IN_TEM_PHU_DIR", $AppDir, "Machine")
}
Write-Host "[OK] Da luu IN_TEM_PHU_DIR = $AppDir"

Write-Host ""
Write-Host "[2/3] Dang dang ky Windows Scheduled Task tu dong chay server.js khi mo may..."
$taskName = "InTemPhuTramIn"
$nodeCmd = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $nodeCmd) {
    throw "Chua tim thay Node.js tren may tinh nay."
}
$serverJs = Join-Path $AppDir "server.js"
$action = New-ScheduledTaskAction -Execute $nodeCmd -Argument "`"$serverJs`"" -WorkingDirectory $AppDir
$trigger = New-ScheduledTaskTrigger -AtLogOn
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)

try {
    Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings -Description "Tu dong chay Tram In Tem Phu Dai Tai Loi" -Force | Out-Null
    Write-Host "[OK] Da dang ky Task '$taskName' tu dong bat khi dang nhap Windows."
} catch {
    Write-Host ("[!] Khong the dang ky Task (co the can quyen Admin): " + $_.Exception.Message)
}

Write-Host ""
Write-Host "[3/3] Huong dan ket noi GitHub Actions Self-Hosted Runner:"
Write-Host "-------------------------------------------------------------------"
Write-Host "  1. Mo GitHub -> Repo 'toilagatau234/in-tem-phu' -> Settings -> Actions -> Runners"
Write-Host "  2. Bam 'New self-hosted runner' -> chon 'Windows' (x64)"
Write-Host "  3. Tao thu muc C:\actions-runner va chay cac lenh tai ve tu GitHub"
Write-Host "  4. Khi chay ./config.cmd, nhap them label: warehouse"
Write-Host "     Vi du: .\config.cmd --url https://github.com/toilagatau234/in-tem-phu --token <TOKEN> --labels warehouse"
Write-Host "  5. Chay .\svc.cmd install va .\svc.cmd start (bang quyen Admin) de Runner chay ngam 24/7."
Write-Host "-------------------------------------------------------------------"
Write-Host ""
Write-Host "Hoan tat! Tu nay moi lan ban push code len nhanh 'main', may kho se tu dong cap nhat."
