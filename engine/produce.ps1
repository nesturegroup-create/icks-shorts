# produce.ps1 — end-to-end: render all frames → encode MP4 → (optional) mix voice
# usage:  .\produce.ps1 <slug> [-NoVoice] [-Frames "0-591"] [-Workers 1|2]
#   slug:    project folder name under D:\ricks-shorts\projects\
#   NoVoice: skip audio mix even if voice.mp3 exists
#   Frames:  range to render (default: pulled from story.js TOTAL)
#   Workers: 1 (serial) or 2 (parallel — splits frame range, needs 4+ cores)

param(
    [Parameter(Mandatory=$true)] [string] $Slug,
    [switch] $NoVoice,
    [string] $Frames = "",
    [int] $Workers = 1,
    [switch] $Resume
)

. "$PSScriptRoot\config.ps1"

$proj = "$RICK_PROJECTS\$Slug"
if (-not (Test-Path $proj)) {
    Write-Host "ERROR: Project not found: $proj" -ForegroundColor Red
    Write-Host "Run: .\new-video.ps1 $Slug  to create it first." -ForegroundColor Yellow
    exit 1
}

Set-Location $proj

# detect frame range from story.js TOTAL
if (-not $Frames) {
    $storyText = Get-Content "web\story.js" -Raw
    if ($storyText -match 'TOTAL\s*=\s*(\d+)') {
        $total = [int]$matches[1]
        $Frames = "0-$($total - 1)"
        Write-Host "Auto-detected TOTAL=$total → rendering frames $Frames" -ForegroundColor Cyan
    } else {
        Write-Host "ERROR: Couldn't detect TOTAL from web\story.js. Pass -Frames manually." -ForegroundColor Red
        exit 1
    }
}

# estimate
$parts = $Frames -split '-'
$nFrames = [int]$parts[1] - [int]$parts[0] + 1
Rick-EstimateTime $nFrames | Write-Host -ForegroundColor Cyan

# --- render ---
Write-Host "`n=== render ===" -ForegroundColor Cyan
$t0 = Get-Date
if ($Resume) { $env:RESUME = "1" } else { $env:RESUME = "" }

if ($Workers -eq 2) {
    # split range into two halves
    $a = [int]$parts[0]; $b = [int]$parts[1]
    $mid = [math]::Floor(($a + $b) / 2)
    Write-Host "Parallel: worker1=$a-$mid  worker2=$($mid+1)-$b" -ForegroundColor Yellow
    $j1 = Start-Job -ScriptBlock {
        param($dir, $r); Set-Location $dir
        $env:MODE = "gpu"; $env:PLAYWRIGHT_BROWSERS_PATH = "D:\pytools\playwright-browsers"
        $env:TEMP = "D:\pytools\tmp"; $env:TMP = "D:\pytools\tmp"
        node render.mjs frames $r 2>&1
    } -ArgumentList $proj, "$a-$mid"
    $j2 = Start-Job -ScriptBlock {
        param($dir, $r); Set-Location $dir
        $env:MODE = "gpu"; $env:PLAYWRIGHT_BROWSERS_PATH = "D:\pytools\playwright-browsers"
        $env:TEMP = "D:\pytools\tmp"; $env:TMP = "D:\pytools\tmp"
        node render.mjs frames $r 2>&1
    } -ArgumentList $proj, "$($mid+1)-$b"
    Wait-Job $j1, $j2 | Out-Null
    Receive-Job $j1 | Select-Object -Last 3
    Receive-Job $j2 | Select-Object -Last 3
    Remove-Job $j1, $j2
} else {
    node render.mjs frames $Frames 2>&1 | Select-Object -Last 5
}
$renderMin = [math]::Round(((Get-Date) - $t0).TotalMinutes, 1)
Write-Host "Render done in $renderMin min" -ForegroundColor Green

# --- encode ---
Write-Host "`n=== encode ===" -ForegroundColor Cyan
$outName = "$Slug" + "_visual.mp4"
ffmpeg -y -framerate 30 -i "frames\f%04d.jpg" -c:v libx264 -crf 17 -preset slow -pix_fmt yuv420p -movflags +faststart "out\$outName" 2>&1 | Select-Object -Last 2
$size = [math]::Round((Get-Item "out\$outName").Length / 1MB, 1)
Write-Host "  out\$outName — $size MB" -ForegroundColor Green

# --- mix voice ---
$voicePath = "$proj\voice.mp3"
if ((Test-Path $voicePath) -and -not $NoVoice) {
    Write-Host "`n=== mix voice ===" -ForegroundColor Cyan
    $audioName = "$Slug" + "_with_voice.mp4"
    $videoDur = [double](ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "out\$outName")
    $audioDur = [double](ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 $voicePath)
    Write-Host "video=$videoDur sec  voice=$audioDur sec" -ForegroundColor Cyan
    if ($audioDur -le $videoDur + 0.5) {
        # audio fits, straightforward mix
        ffmpeg -y -i "out\$outName" -i $voicePath -c:v copy -c:a aac -b:a 192k -shortest "out\$audioName" 2>&1 | Select-Object -Last 1
    } else {
        # audio longer than video — hold last frame
        $pad = [math]::Ceiling($audioDur - $videoDur + 0.5)
        Write-Host "audio longer by $pad sec — holding last frame" -ForegroundColor Yellow
        ffmpeg -y -i "out\$outName" -i $voicePath `
            -filter_complex "[0:v]tpad=stop_mode=clone:stop_duration=$pad[v]" `
            -map "[v]" -map 1:a -c:v libx264 -crf 17 -preset fast -pix_fmt yuv420p -c:a aac -b:a 192k -shortest "out\$audioName" 2>&1 | Select-Object -Last 1
    }
    $asize = [math]::Round((Get-Item "out\$audioName").Length / 1MB, 1)
    Write-Host "  out\$audioName — $asize MB" -ForegroundColor Green
}

$totalMin = [math]::Round(((Get-Date) - $t0).TotalMinutes, 1)
Write-Host "`nTOTAL: $totalMin min" -ForegroundColor Green
Write-Host "Deliverable: $proj\out\" -ForegroundColor Green
