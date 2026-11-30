param(
    [string]$ImagePath = "",
    [string[]]$ImagePaths = @(),
    [string]$PrinterName = "Xprinter XP-365B",
    [int]$Copies = 1,
    [int]$ShowNumbering = 1,
    [int]$TotalCount = 0,
    [int]$StartNumber = 1,
    [int]$TestPreview = 0,
    [string]$DocumentName = "DTL In Tem Phu",
    [string]$PaperMode = "auto",
    [double]$WidthMm = 0,
    [double]$HeightMm = 0
)

Add-Type -AssemblyName System.Drawing

# 1. Thu thap toan bo danh sach anh can in
$allImages = New-Object System.Collections.Generic.List[string]

function Add-ValidPath([string]$p) {
    if (-not $p) { return }
    $clean = $p.Trim().Trim('"').Trim("'")
    if (-not $clean) { return }
    
    # Tach neu truyen chuoi cach nhau boi dau phay hoac cham phay
    if ($clean.Contains(",") -or $clean.Contains(";")) {
        $parts = $clean.Split(",;")
        foreach ($sub in $parts) {
            Add-ValidPath $sub
        }
        return
    }

    if ([System.IO.File]::Exists($clean)) {
        $allImages.Add([System.IO.Path]::GetFullPath($clean))
    } elseif (Test-Path $clean) {
        $resolved = (Resolve-Path $clean).Path
        $allImages.Add($resolved)
    }
}

if ($ImagePaths -and $ImagePaths.Count -gt 0) {
    foreach ($item in $ImagePaths) {
        Add-ValidPath $item
    }
}

if ($ImagePath) {
    Add-ValidPath $ImagePath
}

if ($allImages.Count -eq 0) {
    Write-Error "No valid image files provided to print."
    exit 1
}

$doc = New-Object System.Drawing.Printing.PrintDocument
$doc.PrinterSettings.PrinterName = $PrinterName
$doc.DocumentName = $DocumentName

$rollNameRegex = "Xprinter|XP-|KPOS|4BARCODE|3B-365|365B|iPOS|Barcode|Label|Thermal|Gprinter|HPRT"
$isCustomRoll = ($PaperMode -eq "custom" -and $WidthMm -gt 0 -and $HeightMm -gt 0)
$isRollPrinter = ($PaperMode -eq "roll58x40") -or $isCustomRoll -or ($PaperMode -eq "auto" -and ($PrinterName -match $rollNameRegex))

if ($TestPreview -eq 0 -and -not $doc.PrinterSettings.IsValid) {
    # Tu dong tim may in tuong thich neu ten bi lech (VD: Copy 1 hoac viet tat)
    $installed = [System.Drawing.Printing.PrinterSettings]::InstalledPrinters
    $alt = $null
    if ($isRollPrinter) {
        $alt = $installed | Where-Object { $_ -match $rollNameRegex } | Select-Object -First 1
    } elseif ($PrinterName -like "*Canon*" -or $PrinterName -like "*Brother*" -or $PrinterName -like "*HP*") {
        $alt = $installed | Where-Object { $_ -like "*Canon*" -or $_ -like "*Brother*" -or $_ -like "*HP*" -or $_ -like "*Epson*" } | Select-Object -First 1
    }
    if ($alt) {
        $PrinterName = $alt
        $doc.PrinterSettings.PrinterName = $PrinterName
    }
}

if ($TestPreview -eq 0 -and -not $doc.PrinterSettings.IsValid) {
    Write-Error "Printer '$PrinterName' is not valid or not installed."
    exit 2
}

# 2. Cau hinh kho giay va chieu in (Custom roll <= 80mm, Roll 58x40 hoac Van phong A4)
if ($isCustomRoll) {
    $w100 = [int][Math]::Round($WidthMm * 100 / 25.4)
    $h100 = [int][Math]::Round($HeightMm * 100 / 25.4)
    $foundCustom = $null
    foreach ($p in $doc.PrinterSettings.PaperSizes) {
        if (([Math]::Abs($p.Width - $w100) -le 10 -and [Math]::Abs($p.Height - $h100) -le 10) -or
            ([Math]::Abs($p.Width - $h100) -le 10 -and [Math]::Abs($p.Height - $w100) -le 10)) {
            $foundCustom = $p
            break
        }
    }
    if (-not $foundCustom) {
        $safeSizeName = "DTL_" + [int][Math]::Round($WidthMm) + "x" + [int][Math]::Round($HeightMm)
        $foundCustom = New-Object System.Drawing.Printing.PaperSize($safeSizeName, $w100, $h100)
    }
    $doc.DefaultPageSettings.PaperSize = $foundCustom
    if ($WidthMm -ge $HeightMm) {
        $doc.DefaultPageSettings.Landscape = ($doc.DefaultPageSettings.PaperSize.Width -lt $doc.DefaultPageSettings.PaperSize.Height)
    } else {
        $doc.DefaultPageSettings.Landscape = ($doc.DefaultPageSettings.PaperSize.Width -gt $doc.DefaultPageSettings.PaperSize.Height)
    }
} elseif ($isRollPrinter) {
    $foundPaper = $null
    # Tim kho theo kich thuoc thuc te ~58x40mm (Width 220-235, Height 150-165)
    foreach ($p in $doc.PrinterSettings.PaperSizes) {
        if (($p.Width -ge 220 -and $p.Width -le 235 -and $p.Height -ge 150 -and $p.Height -le 165) -or
            ($p.Width -ge 150 -and $p.Width -le 165 -and $p.Height -ge 220 -and $p.Height -le 235)) {
            $foundPaper = $p
            break
        }
    }
    # Neu chua thay, tim theo ten "58x40" hoac "USER"
    if (-not $foundPaper) {
        foreach ($p in $doc.PrinterSettings.PaperSizes) {
            if ($p.PaperName -eq "58x40" -or $p.PaperName -eq "USER") {
                $foundPaper = $p
                break
            }
        }
    }
    if ($foundPaper) {
        $doc.DefaultPageSettings.PaperSize = $foundPaper
    }

    # DAM BAO TUYET DOI: Bounds.Width = 228 (58mm) va Bounds.Height = 157 (40mm)
    # Neu driver dinh nghia Width > Height: Landscape = $false
    # Neu driver dinh nghia Width < Height: Landscape = $true
    if ($doc.DefaultPageSettings.PaperSize.Width -gt $doc.DefaultPageSettings.PaperSize.Height) {
        $doc.DefaultPageSettings.Landscape = $false
    } else {
        $doc.DefaultPageSettings.Landscape = $true
    }
} else {
    # May in van phong A4 (Brother, Canon, HP, Epson, Pantum...)
    $foundA4 = $null
    foreach ($p in $doc.PrinterSettings.PaperSizes) {
        if ($p.PaperName -eq "A4" -or $p.PaperName -like "*A4*" -or $p.Kind -eq [System.Drawing.Printing.PaperKind]::A4) {
            $foundA4 = $p
            break
        }
    }
    if ($foundA4) {
        $doc.DefaultPageSettings.PaperSize = $foundA4
    }
    $doc.DefaultPageSettings.Landscape = $false

    # Tu dong chon khay giay chinh (Auto/AutomaticFeed) tranh bi treo cho khay nap tay
    foreach ($src in $doc.PrinterSettings.PaperSources) {
        if ($src.Kind -eq [System.Drawing.Printing.PaperSourceKind]::AutomaticFeed -or $src.SourceName -like "*Auto*" -or $src.SourceName -like "*Cassette*") {
            $doc.DefaultPageSettings.PaperSource = $src
            break
        }
    }
}

$doc.DefaultPageSettings.Margins = New-Object System.Drawing.Printing.Margins(0, 0, 0, 0)
$doc.OriginAtMargins = $false

# 3. Xu ly in nhieu trang (Multi-page document - VD: Phieu kien A4 nhieu to)
if ($allImages.Count -gt 1) {
    $script:pageIdx = 0
    $doc.PrinterSettings.Copies = [Math]::Max(1, $Copies)

    $doc.add_PrintPage({
        param($sender, $e)
        $e.Graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $e.Graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $e.Graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
        $e.Graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::ClearTypeGridFit

        $imgPath = $allImages[$script:pageIdx]
        $pageImg = [System.Drawing.Image]::FromFile($imgPath)
        $e.Graphics.DrawImage($pageImg, 0, 0, $e.PageBounds.Width, $e.PageBounds.Height)
        $pageImg.Dispose()

        $script:pageIdx++
        if ($script:pageIdx -lt $allImages.Count) {
            $e.HasMorePages = $true
        } else {
            $e.HasMorePages = $false
        }
    })
} else {
    # 4. Xu ly in 1 anh voi so luong copies (Tem cuon 58x40 hoac 1 to A4 don le)
    $singleImgPath = $allImages[0]
    $img = [System.Drawing.Image]::FromFile($singleImgPath)
    $actualTotal = if ($TotalCount -gt 0) { $TotalCount } else { $Copies }
    $script:currentCopy = $StartNumber
    $script:endCopy = $StartNumber + $Copies - 1

    if ($ShowNumbering -eq 1 -and $actualTotal -gt 1) {
        $doc.PrinterSettings.Copies = 1
        $tagFont = New-Object System.Drawing.Font("Arial", 5.5, [System.Drawing.FontStyle]::Bold)
        $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::Black, 0.8)

        $doc.add_PrintPage({
            param($sender, $e)
            $e.Graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $e.Graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
            $e.Graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
            $e.Graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::ClearTypeGridFit

            # Ve tem phu kin kho giay
            $e.Graphics.DrawImage($img, 0, 0, $e.PageBounds.Width, $e.PageBounds.Height)

            # Dong dau so thu tu len goc phai tren
            $tagText = "$($script:currentCopy)/$actualTotal"
            $textSize = $e.Graphics.MeasureString($tagText, $tagFont)

            $padX = 2.5
            $padY = 1.0
            $boxW = $textSize.Width + ($padX * 2)
            $boxH = $textSize.Height + ($padY * 2)
            $boxX = $e.PageBounds.Width - $boxW - 6
            $boxY = 4

            $e.Graphics.FillRectangle([System.Drawing.Brushes]::White, $boxX, $boxY, $boxW, $boxH)
            $e.Graphics.DrawRectangle($pen, $boxX, $boxY, $boxW, $boxH)
            $e.Graphics.DrawString($tagText, $tagFont, [System.Drawing.Brushes]::Black, ($boxX + $padX), ($boxY + $padY))

            if ($script:currentCopy -lt $script:endCopy) {
                $script:currentCopy++
                $e.HasMorePages = $true
            } else {
                $e.HasMorePages = $false
            }
        })
    } else {
        $doc.PrinterSettings.Copies = [Math]::Max(1, $Copies)
        $doc.add_PrintPage({
            param($sender, $e)
            $e.Graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $e.Graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
            $e.Graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
            $e.Graphics.DrawImage($img, 0, 0, $e.PageBounds.Width, $e.PageBounds.Height)
        })
    }
}

try {
    if ($TestPreview -eq 1) {
        $doc.PrintController = New-Object System.Drawing.Printing.PreviewPrintController
    } else {
        $doc.PrintController = New-Object System.Drawing.Printing.StandardPrintController
    }
    $doc.Print()
    $pageCount = if ($allImages.Count -gt 1) { $allImages.Count } else { $Copies }
    Write-Output "PRINT_SUCCESS: Spooled $pageCount pages to '$PrinterName' (Bounds: $($doc.DefaultPageSettings.Bounds.Width)x$($doc.DefaultPageSettings.Bounds.Height))"
} catch {
    Write-Error "Print error: $_"
    exit 3
} finally {
    if ($img) { $img.Dispose() }
    $doc.Dispose()
    if ($tagFont) { $tagFont.Dispose() }
    if ($pen) { $pen.Dispose() }
}
