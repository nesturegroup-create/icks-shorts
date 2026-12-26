# burn-captions.ps1 — overlay Rick's Clips style white captions onto a video
# usage:  .\burn-captions.ps1 <input.mp4> <output.mp4> <captions-file>
#
# captions-file format (one line per caption):
#   START_SEC-END_SEC  TEXT
# example:
#   0.0-1.5   Sailors got lost at sea.
#   1.5-3.0   They could find north.

param(
    [Parameter(Mandatory=$true)] [string] $Input,
    [Parameter(Mandatory=$true)] [string] $Output,
    [Parameter(Mandatory=$true)] [string] $CaptionsFile
)

$lines = Get-Content $CaptionsFile | Where-Object { $_ -match '^\s*(\d+\.?\d*)-(\d+\.?\d*)\s+(.+)$' }
$filters = @()
foreach ($line in $lines) {
    if ($line -match '^\s*(\d+\.?\d*)-(\d+\.?\d*)\s+(.+)$') {
        $start = [double]$matches[1]
        $end = [double]$matches[2]
        $text = $matches[3].Trim() -replace "'", "\'" -replace ':', '\:' -replace ',', '\,'
        # Rick's Clips style: bold white Arial-like, center-bottom, shadow/outline for readability
        $filters += "drawtext=text='$text':fontfile='C\:/Windows/Fonts/arialbd.ttf':fontsize=64:fontcolor=white:borderw=6:bordercolor=black:box=0:x=(w-text_w)/2:y=h*0.72:enable='between(t,$start,$end)'"
    }
}
$filterComplex = $filters -join ','

$tempFilter = [System.IO.Path]::GetTempFileName() + ".txt"
$filterComplex | Out-File $tempFilter -Encoding ascii

Write-Host "=== burning $($lines.Count) captions ===" -ForegroundColor Cyan
ffmpeg -y -i $Input -vf "/$tempFilter" -c:a copy $Output 2>&1 | Select-Object -Last 3
Remove-Item $tempFilter -ErrorAction SilentlyContinue

if (Test-Path $Output) {
    $size = [math]::Round((Get-Item $Output).Length / 1MB, 1)
    Write-Host "Output: $Output — $size MB" -ForegroundColor Green
}
