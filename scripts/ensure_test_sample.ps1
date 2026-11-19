param(
    [string]$OutPath = ""
)

if (-not $OutPath) {
    $OutPath = Join-Path $PSScriptRoot "..\data_debug\test_sample.png"
}

$parentDir = Split-Path -Path $OutPath -Parent
if ($parentDir -and -not (Test-Path $parentDir)) {
    New-Item -ItemType Directory -Path $parentDir -Force | Out-Null
}

if (-not (Test-Path $OutPath)) {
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
    $g.DrawString("Kich thuoc: 58x40mm OK", $fontSub, [System.Drawing.Brushes]::Black, 15, 70)
    $g.DrawString("Ngay: " + (Get-Date -Format "dd/MM/yyyy HH:mm"), $fontSub, [System.Drawing.Brushes]::Black, 15, 95)
    $pen.Dispose()
    $fontTitle.Dispose()
    $fontSub.Dispose()
    $g.Dispose()
    $bmp.Save($OutPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
}

Write-Output $OutPath
