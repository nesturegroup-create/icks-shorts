# Rick's Clips production system — global config
# Dot-source this at the start of every production script:  . D:\ricks-shorts\engine\config.ps1

$ErrorActionPreference = 'Continue'

# roots
$Global:RICK_ROOT      = "D:\ricks-shorts"
$Global:RICK_ENGINE    = "$RICK_ROOT\engine"
$Global:RICK_ASSETS    = "$RICK_ROOT\assets"
$Global:RICK_TEMPLATES = "$RICK_ROOT\templates"
$Global:RICK_PROJECTS  = "$RICK_ROOT\projects"
$Global:RICK_KIT       = "$RICK_ROOT\skill\cartoon-short-kit"

# tools on D:
$Global:RICK_PY   = "D:\pytools\venv\Scripts\python.exe"
$Global:RICK_UV   = "C:\Users\FAYSAL COMPUTER\AppData\Local\Microsoft\WinGet\Packages\astral-sh.uv_Microsoft.Winget.Source_8wekyb3d8bbwe\uv.exe"
$Global:RICK_TOON = "D:\pytools\claude-animated-shorts\templates\bridge\toon.ts"

# render env — keep every byte off C:
$env:TEMP = "D:\pytools\tmp"
$env:TMP  = "D:\pytools\tmp"
$env:PLAYWRIGHT_BROWSERS_PATH = "D:\pytools\playwright-browsers"
$env:npm_config_cache  = "D:\pytools\npm-cache"
$env:UV_CACHE_DIR      = "D:\pytools\cache"
$env:PIP_CACHE_DIR     = "D:\pytools\pip-cache"
$env:MODE = "gpu"  # default to hardware WebGL — fallback: set MODE=soft

# verified rates on this machine (update after speed tests)
$Global:RICK_SPEED_GPU  = 0.93  # s/frame with Intel HD 520 via D3D11
$Global:RICK_SPEED_SOFT = 5.26  # s/frame with SwiftShader

function Rick-EstimateTime($frames) {
  $gpu = [math]::Round($frames * $RICK_SPEED_GPU / 60, 1)
  $soft = [math]::Round($frames * $RICK_SPEED_SOFT / 60, 1)
  "GPU: $gpu min  |  Soft fallback: $soft min  |  Frames: $frames"
}
