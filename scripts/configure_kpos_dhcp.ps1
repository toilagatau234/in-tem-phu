[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host "   CONG CU CAU HINH NET DHCP CHO XPRINTER XP-365B & KPOS 365B      " -ForegroundColor Cyan
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host ""

# 0. Chay auto-setup USB neu chua co hang doi may in
$setupUsb = Join-Path $PSScriptRoot "setup_kpos_usb.ps1"
if (Test-Path $setupUsb) {
    & $setupUsb -Silent | Out-Null
}

# 1. Quet cac thiet bi may in tem dang cam USB (Xprinter, KPOS 365B, 4BARCODE...)
$thermalPattern = "Xprinter|XP-|KPOS|4BARCODE|3B-365|365B|iPOS|Barcode|Label|Thermal"
$activeUsbList = @(Get-CimInstance Win32_PnPEntity -Filter "PNPDeviceID LIKE 'USBPRINT%'" -ErrorAction SilentlyContinue | Where-Object {
    $_.Status -eq "OK" -and ($_.Name -match $thermalPattern -or $_.PNPDeviceID -match $thermalPattern)
})

$allPrinters = @(Get-CimInstance Win32_Printer -ErrorAction SilentlyContinue)
$rollPrinters = @($allPrinters | Where-Object {
    $_.Name -match $thermalPattern -or $_.DriverName -match $thermalPattern
} | Sort-Object { if ($_.Name -match "Xprinter|XP-365") { 0 } else { 1 } }, Name)

if ($activeUsbList.Count -eq 0) {
    Write-Host "[!] Khong thay may in tem nao dang cam qua cap USB!" -ForegroundColor Yellow
    Write-Host "    Hay cam cap USB vao may in (Xprinter hoac KPOS) va bat nguon truoc khi chay lenh nay." -ForegroundColor Yellow
    Write-Host ""
    exit 1
}

$targetPrinterName = $null
if ($activeUsbList.Count -eq 1) {
    $dev = $activeUsbList[0]
    $match = [regex]::Match($dev.PNPDeviceID, "(USB\d+)$")
    $realPort = if ($match.Success) { $match.Groups[1].Value } else { "" }
    Write-Host ("[+] Phat hien may in USB: " + $dev.Name + " (Cong: " + $realPort + ")") -ForegroundColor Green

    $matchedPrinter = $rollPrinters | Where-Object { $_.PortName -eq $realPort } | Select-Object -First 1
    if (-not $matchedPrinter) {
        if ($dev.Name -match "KPOS|4BARCODE|3B-365") {
            $matchedPrinter = $rollPrinters | Where-Object { $_.Name -match "KPOS|4BARCODE|3B-365" } | Select-Object -First 1
        } else {
            $matchedPrinter = $rollPrinters | Where-Object { $_.Name -match "Xprinter|XP-365" } | Select-Object -First 1
        }
    }
    if ($matchedPrinter) {
        $targetPrinterName = $matchedPrinter.Name
        if ($realPort -and $matchedPrinter.PortName -ne $realPort) {
            try {
                Set-Printer -Name $targetPrinterName -PortName $realPort -ErrorAction Stop
                Write-Host ("[+] Da dong bo '" + $targetPrinterName + "' sang cong " + $realPort) -ForegroundColor Green
            } catch {
                Write-Host ("[!] Khong the dat cong: " + $_.Exception.Message) -ForegroundColor Yellow
            }
        }
    }
} else {
    Write-Host "Phat hien nhieu may in tem dang cam USB:" -ForegroundColor White
    $candidates = @()
    for ($i = 0; $i -lt $activeUsbList.Count; $i++) {
        $dev = $activeUsbList[$i]
        $match = [regex]::Match($dev.PNPDeviceID, "(USB\d+)$")
        $realPort = if ($match.Success) { $match.Groups[1].Value } else { "" }
        $mp = $rollPrinters | Where-Object { $_.PortName -eq $realPort } | Select-Object -First 1
        $qName = if ($mp) { $mp.Name } else { $dev.Name }
        $candidates += [PSCustomObject]@{ Queue = $qName; Port = $realPort; Device = $dev.Name }
        Write-Host ("  [" + ($i + 1) + "] " + $qName + " (" + $dev.Name + " @ " + $realPort + ")") -ForegroundColor White
    }
    $pick = Read-Host ("Chon may muon cai DHCP (1-" + $candidates.Count + ", ENTER de chon tat ca)")
    if (-not $pick) {
        $targetPrinterName = "__ALL__"
    } else {
        $idx = 1
        if ([int]::TryParse($pick.Trim(), [ref]$idx) -and $idx -ge 1 -and $idx -le $candidates.Count) {
            $targetPrinterName = $candidates[$idx - 1].Queue
        } else {
            $targetPrinterName = $candidates[0].Queue
        }
    }
}

$targets = New-Object System.Collections.Generic.List[string]
if ($targetPrinterName -eq "__ALL__") {
    foreach ($dev in $activeUsbList) {
        $match = [regex]::Match($dev.PNPDeviceID, "(USB\d+)$")
        $realPort = if ($match.Success) { $match.Groups[1].Value } else { "" }
        $mp = $rollPrinters | Where-Object { $_.PortName -eq $realPort } | Select-Object -First 1
        if ($mp) { $targets.Add($mp.Name) }
    }
} elseif ($targetPrinterName) {
    $targets.Add($targetPrinterName)
}

if ($targets.Count -eq 0) {
    Write-Host "[X] Khong tim thay hang doi may in Windows tuong ung. Hay chay '3-Cau-Hinh-May-In-Xprinter.bat' truoc!" -ForegroundColor Red
    exit 1
}

# 3. Dinh nghia RawPrinterHelper gui lenh RAW vao Spooler
$typeDef = @"
using System;
using System.Runtime.InteropServices;

public class RawPrinterHelper {
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Ansi)]
    public class DOCINFOA {
        [MarshalAs(UnmanagedType.LPStr)] public string pDocName;
        [MarshalAs(UnmanagedType.LPStr)] public string pOutputFile;
        [MarshalAs(UnmanagedType.LPStr)] public string pDataType;
    }

    [DllImport("winspool.Drv", EntryPoint = "OpenPrinterA", SetLastError = true, CharSet = CharSet.Ansi, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool OpenPrinter([MarshalAs(UnmanagedType.LPStr)] string szPrinter, out IntPtr hPrinter, IntPtr pd);

    [DllImport("winspool.Drv", EntryPoint = "ClosePrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool ClosePrinter(IntPtr hPrinter);

    [DllImport("winspool.Drv", EntryPoint = "StartDocPrinterA", SetLastError = true, CharSet = CharSet.Ansi, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool StartDocPrinter(IntPtr hPrinter, Int32 level, [In, MarshalAs(UnmanagedType.LPStruct)] DOCINFOA di);

    [DllImport("winspool.Drv", EntryPoint = "EndDocPrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool EndDocPrinter(IntPtr hPrinter);

    [DllImport("winspool.Drv", EntryPoint = "StartPagePrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool StartPagePrinter(IntPtr hPrinter);

    [DllImport("winspool.Drv", EntryPoint = "EndPagePrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool EndPagePrinter(IntPtr hPrinter);

    [DllImport("winspool.Drv", EntryPoint = "WritePrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, Int32 dwCount, out Int32 dwWritten);

    public static bool SendRaw(string szPrinterName, string command) {
        byte[] bytes = System.Text.Encoding.ASCII.GetBytes(command);
        IntPtr hPrinter = IntPtr.Zero;
        DOCINFOA di = new DOCINFOA();
        di.pDocName = "Printer NET DHCP Setup";
        di.pDataType = "RAW";

        if (!OpenPrinter(szPrinterName, out hPrinter, IntPtr.Zero)) return false;
        if (!StartDocPrinter(hPrinter, 1, di)) { ClosePrinter(hPrinter); return false; }
        if (!StartPagePrinter(hPrinter)) { EndDocPrinter(hPrinter); ClosePrinter(hPrinter); return false; }

        IntPtr pUnmanagedBytes = Marshal.AllocCoTaskMem(bytes.Length);
        Marshal.Copy(bytes, 0, pUnmanagedBytes, bytes.Length);

        int dwWritten = 0;
        bool success = WritePrinter(hPrinter, pUnmanagedBytes, bytes.Length, out dwWritten);
        Marshal.FreeCoTaskMem(pUnmanagedBytes);

        EndPagePrinter(hPrinter);
        EndDocPrinter(hPrinter);
        ClosePrinter(hPrinter);
        return success;
    }
}
"@

Add-Type -TypeDefinition $typeDef -ErrorAction SilentlyContinue

$tsplCommands = "NET DHCP`r`nSOUND 2,100`r`n"

foreach ($tName in $targets) {
    $stuck = @(Get-PrintJob -PrinterName $tName -ErrorAction SilentlyContinue)
    if ($stuck.Count -gt 0) {
        Write-Host ("-> Dang don sach " + $stuck.Count + " lenh in ton dong tren '" + $tName + "'...") -ForegroundColor Gray
        foreach ($j in $stuck) {
            Remove-PrintJob -PrinterName $tName -ID $j.Id -ErrorAction SilentlyContinue
        }
    }

    Write-Host ("-> Dang gui lenh bat NET DHCP toi '" + $tName + "'...") -ForegroundColor Cyan
    $ok = [RawPrinterHelper]::SendRaw($tName, $tsplCommands)
    if ($ok) {
        Write-Host ("[OK] Da gui thanh cong lenh NET DHCP toi '" + $tName + "'!") -ForegroundColor Green
    } else {
        Write-Host ("[X] Khong the gui lenh qua Spooler toi '" + $tName + "'. Kiem tra cap USB!") -ForegroundColor Red
    }
}

Write-Host ""
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host "   CAC BUOC TIEP THEO:" -ForegroundColor White
Write-Host "   1. Tat nguon may in, cam day mang LAN tu Router vao may in." -ForegroundColor White
Write-Host "   2. Bat nguon may in -> Router se tu cap IP moi cung dai mang." -ForegroundColor White
Write-Host "   3. In phieu Self-Test: Tat nguon -> Giu nut FEED -> Bat nguon," -ForegroundColor White
Write-Host "      nghe 1 tieng bip buong tay ngay de xem dia chi IP moi." -ForegroundColor White
Write-Host "   4. Chay '4-Doi-IP-May-In.bat' de gan IP moi do vao Windows." -ForegroundColor White
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host ""
