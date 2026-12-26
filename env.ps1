# Rick's Clips render env — redirect all caches/temp OFF C: drive onto D:
# Usage (PowerShell): . D:\ricks-shorts\env.ps1
# Then any node / python / playwright / ffmpeg invoked from that shell writes only to D:.

$ErrorActionPreference = 'Continue'

# temp
New-Item -ItemType Directory -Force "D:\pytools\tmp" | Out-Null
$env:TEMP = "D:\pytools\tmp"
$env:TMP  = "D:\pytools\tmp"

# node / npm
New-Item -ItemType Directory -Force "D:\pytools\npm-cache", "D:\pytools\npm-prefix" | Out-Null
$env:npm_config_cache  = "D:\pytools\npm-cache"
$env:npm_config_prefix = "D:\pytools\npm-prefix"

# python / uv / pip
$env:UV_PYTHON_INSTALL_DIR = "D:\pytools\py"
$env:UV_CACHE_DIR          = "D:\pytools\cache"
$env:PIP_CACHE_DIR         = "D:\pytools\pip-cache"
$env:PYTHONUSERBASE        = "D:\pytools\pyuser"

# playwright
$env:PLAYWRIGHT_BROWSERS_PATH = "D:\pytools\playwright-browsers"

# ffmpeg logs/temp
$env:FFREPORT = ""

# convenient aliases pointing to the tools on D:
$script:PY  = "D:\pytools\venv\Scripts\python.exe"      # with numpy + Pillow
$script:PYR = "D:\pytools\py\cpython-3.12.13-windows-x86_64-none\python.exe"

# path: prepend Node, D: tools
$env:PATH = "D:\pytools\venv\Scripts;D:\pytools\py\cpython-3.12.13-windows-x86_64-none;$env:PATH"

"Render env loaded. TEMP=D:\pytools\tmp  PY=$PY"
