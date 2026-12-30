# Zero-dependency Windows image optimizer for Xi'an Metro emblem display copies.
# Reads full-resolution JPGs from assets/source/image/ (read-only) and writes
# resized, web-friendly JPG copies to public/emblems/<stationId>.jpg using
# src/data/stations.json for deterministic mapping.

param(
  [int]$MaxDimension = 960,
  [long]$JpegQuality = 82
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$stationsPath = Join-Path $root 'src\data\stations.json'
$outDir = Join-Path $root 'public\emblems'

if (-not (Test-Path $outDir)) {
  New-Item -ItemType Directory -Path $outDir | Out-Null
}

$stations = Get-Content -Path $stationsPath -Raw -Encoding UTF8 | ConvertFrom-Json
$jpegCodec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() |
  Where-Object { $_.MimeType -eq 'image/jpeg' } |
  Select-Object -First 1

$encoderParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
$encoderParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter(
  [System.Drawing.Imaging.Encoder]::Quality,
  $JpegQuality
)

$totalSrcBytes = [long]0
$totalOutBytes = [long]0
$count = 0

foreach ($station in $stations) {
  if (-not $station.sourceImageFile) {
    continue
  }

  $srcPath = Join-Path $root ($station.sourceImageFile -replace '/', '\')
  $dstPath = Join-Path $outDir ($station.stationId + '.jpg')
  $totalSrcBytes += (Get-Item $srcPath).Length

  $srcImg = [System.Drawing.Image]::FromFile($srcPath)
  try {
    $srcW = $srcImg.Width
    $srcH = $srcImg.Height
    $scale = [Math]::Min(1.0, [Math]::Min($MaxDimension / [double]$srcW, $MaxDimension / [double]$srcH))
    $dstW = [Math]::Max(1, [int][Math]::Round($srcW * $scale))
    $dstH = [Math]::Max(1, [int][Math]::Round($srcH * $scale))

    $bmp = New-Object System.Drawing.Bitmap($dstW, $dstH, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
    try {
      $graphics = [System.Drawing.Graphics]::FromImage($bmp)
      try {
        $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
        $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
        $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $graphics.Clear([System.Drawing.Color]::White)
        $graphics.DrawImage($srcImg, 0, 0, $dstW, $dstH)
      } finally {
        $graphics.Dispose()
      }
      $bmp.Save($dstPath, $jpegCodec, $encoderParams)
    } finally {
      $bmp.Dispose()
    }
  } finally {
    $srcImg.Dispose()
  }

  $totalOutBytes += (Get-Item $dstPath).Length
  $count++
}

$srcMiB = [Math]::Round($totalSrcBytes / 1MB, 2)
$outMiB = [Math]::Round($totalOutBytes / 1MB, 2)
$ratio = [Math]::Round((1 - ($totalOutBytes / [double]$totalSrcBytes)) * 100, 1)

Write-Host "Optimized $count emblems (max ${MaxDimension}px, JPEG quality $JpegQuality)"
Write-Host "Source total: $srcMiB MiB -> Web copies total: $outMiB MiB (saved $ratio%)"
