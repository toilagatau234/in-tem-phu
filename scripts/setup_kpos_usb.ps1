param(
    [switch]$Silent,
    [switch]$JsonOnly
)

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$thermalPattern = "4BARCODE|3B-365|365B|KPOS|Xprinter|XP-365|XP-D365|iPOS|Gprinter|HPRT|Barcode|Thermal|Label"
$actions = New-Object System.Collections.Generic.List[string]
$usbDevices = New-Object System.Collections.Generic.List[object]
$usbPresentPorts = New-Object System.Collections.Generic.List[string]
$needsDriver = $false

# 1. Scan active USBPRINT devices currently plugged in and powered on
$pnpList = @(Get-CimInstance Win32_PnPEntity -Filter "PNPDeviceID LIKE 'USBPRINT%'" -ErrorAction SilentlyContinue | Where-Object { $_.Status -eq "OK" })
foreach ($dev in $pnpList) {
    $pnpId = [string]$dev.PNPDeviceID
    $devName = [string]$dev.Name
    $portMatch = [regex]::Match($pnpId, "(USB\d+)$")
    if ($portMatch.Success) {
        $port = $portMatch.Groups[1].Value
        if (-not $usbPresentPorts.Contains($port)) {
            $usbPresentPorts.Add($port)
        }
        if ($devName -match $thermalPattern -or $pnpId -match $thermalPattern) {
            $usbDevices.Add([PSCustomObject]@{
                Name = $devName
                PortName = $port
                PNPDeviceID = $pnpId
            })
        }
    }
}

# 2. Check installed printers (only load drivers/ssdal when a new USB device needs provisioning)
$printers = @(Get-CimInstance Win32_Printer -ErrorAction SilentlyContinue)
$preferredDriver = $null
$ssdal = $null
$sdsFile = Join-Path $PSScriptRoot "..\driver\xprinter_58x40.sds"

foreach ($u in $usbDevices) {
    $existingOnPort = $printers | Where-Object { $_.PortName -eq $u.PortName -and ($_.Name -match $thermalPattern -or $_.DriverName -match $thermalPattern) } | Select-Object -First 1
    if ($existingOnPort) {
        continue
    }

    $isKposDevice = ($u.Name -match "4BARCODE|3B-365|KPOS" -or $u.PNPDeviceID -match "4BARCODE|3B-365|KPOS")
    $targetPrinterName = if ($isKposDevice) { "KPOS 365B" } else { "Xprinter XP-365B (USB)" }

    # Check if printer queue exists on another USB port (moved USB slot)
    $existingNamed = $printers | Where-Object {
        ($_.Name -eq $targetPrinterName -or ($isKposDevice -and $_.Name -match "KPOS|4BARCODE|3B-365")) -and
        $_.PortName -like "USB*"
    } | Select-Object -First 1

    if ($existingNamed) {
        try {
            Set-Printer -Name $existingNamed.Name -PortName $u.PortName -ErrorAction Stop
            $actions.Add("REBOUND:$($existingNamed.Name)->$($u.PortName)")
            $printers = @(Get-CimInstance Win32_Printer -ErrorAction SilentlyContinue)
        } catch {
            $actions.Add("ERR_REBIND:$($existingNamed.Name):$($_.Exception.Message)")
        }
        continue
    }

    if (-not $preferredDriver) {
        $drivers = @(Get-PrinterDriver -ErrorAction SilentlyContinue)
        $preferredDriver = $drivers | Where-Object { $_.Name -eq "Xprinter XP-365B" } | Select-Object -First 1
        if (-not $preferredDriver) {
            $preferredDriver = $drivers | Where-Object { $_.Name -match "Xprinter|XP-365|KPOS|4BARCODE|iPOS|TSC" } | Select-Object -First 1
        }
    }

    if (-not $preferredDriver) {
        $needsDriver = $true
        $actions.Add("NEEDS_DRIVER:$($u.Name)@$($u.PortName)")
        continue
    }

    if (-not $ssdal) {
        foreach ($root in @(
            "C:\Program Files\Seagull\Printer Drivers\Packages",
            "C:\Program Files (x86)\Seagull\Printer Drivers\Packages",
            "C:\Seagull"
        )) {
            if (Test-Path $root) {
                $found = Get-ChildItem -Path $root -Filter "ssdal.exe" -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
                if ($found) { $ssdal = $found.FullName; break }
            }
        }
    }

    # Avoid name collision with an existing IP printer of same name
    $nameCollision = $printers | Where-Object { $_.Name -eq $targetPrinterName } | Select-Object -First 1
    if ($nameCollision) {
        $targetPrinterName = "$targetPrinterName ($($u.PortName))"
    }

    try {
        Add-Printer -Name $targetPrinterName -DriverName $preferredDriver.Name -PortName $u.PortName -ErrorAction Stop
        if ($ssdal -and (Test-Path $sdsFile)) {
            Start-Process -FilePath $ssdal -ArgumentList "/p `"$targetPrinterName`" settings import `"$sdsFile`"" -NoNewWindow -Wait -ErrorAction SilentlyContinue
        }
        $actions.Add("ADDED:${targetPrinterName}@$($u.PortName)")
        $printers = @(Get-CimInstance Win32_Printer -ErrorAction SilentlyContinue)
    } catch {
        $actions.Add("ERR_ADD:${targetPrinterName}:$($_.Exception.Message)")
    }
}

$printerList = @($printers | Select-Object Name, DriverName, PortName, Default, WorkOffline, PrinterStatus)

$result = [PSCustomObject]@{
    usbDevices = @($usbDevices.ToArray())
    usbPresentPorts = @($usbPresentPorts.ToArray())
    actions = @($actions.ToArray())
    needsDriver = $needsDriver
    printers = $printerList
}

if ($JsonOnly) {
    $jsonOut = $result | ConvertTo-Json -Depth 4 -Compress
    Write-Output $jsonOut
} elseif (-not $Silent) {
    Write-Host "USB Thermal Devices: $($usbDevices.Count)"
    Write-Host "USB Present Ports  : $($usbPresentPorts -join ', ')"
    if ($actions.Count -gt 0) {
        Write-Host "Actions            : $($actions -join '; ')"
    }
    if ($needsDriver) {
        Write-Host "[!] Missing Xprinter/Seagull printer driver. Run tien-ich/3-Cau-Hinh-May-In-Xprinter.bat" -ForegroundColor Yellow
    }
}
