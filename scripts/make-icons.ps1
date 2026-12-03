param([string]$Root = (Split-Path -Parent $PSScriptRoot))
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$output = Join-Path $Root 'frontend/public/icons'
[void](New-Item -ItemType Directory -Path $output -Force)
$original = [Drawing.Bitmap]::new((Join-Path $Root 'frontend/branding/gta-intel.png'))
try {
    if ($original.Width -ne $original.Height) { throw 'The GTA Intel logo must be square.' }
    $variants = [ordered]@{
        'gta-intel-48.png' = @(48, 1.0)
        'gta-intel-192.png' = @(192, 1.0)
        'gta-intel-512.png' = @(512, 1.0)
        'gta-intel-maskable.png' = @(512, 0.8)
    }
    foreach ($name in $variants.Keys) {
        $side, $scale = $variants[$name]
        $bitmap = [Drawing.Bitmap]::new($side, $side)
        $drawing = [Drawing.Graphics]::FromImage($bitmap)
        try {
            $drawing.Clear($original.GetPixel(0, 0))
            $drawing.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $inner = [int]($side * $scale)
            $start = [int](($side - $inner) / 2)
            $drawing.DrawImage($original, [Drawing.Rectangle]::new($start, $start, $inner, $inner))
            $bitmap.Save((Join-Path $output $name), [Drawing.Imaging.ImageFormat]::Png)
        } finally { $drawing.Dispose(); $bitmap.Dispose() }
    }
} finally { $original.Dispose() }
