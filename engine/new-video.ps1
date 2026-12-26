# new-video.ps1 — scaffold a new video project from the cartoon-short-kit
# usage:  .\new-video.ps1 <slug> [template]
#   slug:     short name for the project folder (e.g. "bridge", "canning")
#   template: "soldier" (default) | "custom" (15-sec 5-shot blank) | "60s" (60-sec 12-shot template)

param(
    [Parameter(Mandatory=$true)] [string] $Slug,
    [ValidateSet("soldier", "custom", "60s")]
    [string] $Template = "soldier"
)

. "$PSScriptRoot\config.ps1"

$proj = "$RICK_PROJECTS\$Slug"
if (Test-Path $proj) {
    Write-Host "ERROR: Project already exists: $proj" -ForegroundColor Red
    exit 1
}

Write-Host "=== scaffolding '$Slug' from '$Template' template ===" -ForegroundColor Cyan

# directory tree
New-Item -ItemType Directory -Force "$proj\web\lib", "$proj\work", "$proj\stills", "$proj\frames", "$proj\out" | Out-Null

# copy engine
Copy-Item "$RICK_KIT\engine\*.js", "$RICK_KIT\engine\index.html" "$proj\web\" -Force

# story template
switch ($Template) {
    "custom" {
        if (Test-Path "$RICK_TEMPLATES\story-blank.js") {
            Copy-Item "$RICK_TEMPLATES\story-blank.js" "$proj\web\story.js" -Force
        } else {
            Copy-Item "$RICK_KIT\example\soldier\story.js" "$proj\web\story.js" -Force
        }
    }
    "60s" {
        Copy-Item "$RICK_TEMPLATES\story-60s.js" "$proj\web\story.js" -Force
    }
    default {
        Copy-Item "$RICK_KIT\example\soldier\story.js" "$proj\web\story.js" -Force
    }
}
Copy-Item "$RICK_KIT\example\soldier\audio.py" "$proj\audio.py" -Force
Copy-Item "$RICK_KIT\tools\*.mjs", "$RICK_KIT\tools\*.py", "$RICK_KIT\tools\*.sh" "$proj\" -Force -ErrorAction SilentlyContinue

# the GPU-enabled renderer is the new default
Copy-Item "$RICK_ENGINE\render-gpu.mjs" "$proj\render.mjs" -Force

# three.js
Copy-Item "$RICK_KIT\three.module.js" "$proj\web\lib\three.module.js" -Force

# toon base (character library with FACE, Pen, head, etc.) + roman cast
$stripScript = Join-Path $env:TEMP "strip_$([guid]::NewGuid()).cjs"
@'
const mod = require('node:module');
const fs = require('fs');
try {
  const src = fs.readFileSync(process.argv[2], 'utf8');
  const stripped = mod.stripTypeScriptTypes(src, { mode: 'transform' });
  fs.writeFileSync(process.argv[3], stripped);
  console.log('toonbase', stripped.length, 'bytes');
} catch (e) { console.log('FAILED', e.message); process.exit(1); }
'@ | Out-File $stripScript -Encoding utf8
& node $stripScript $RICK_TOON "$proj\web\toonbase.js"
Remove-Item $stripScript -ErrorAction SilentlyContinue

Get-Content "$proj\web\toonbase.js", "$proj\web\roman.js" -Raw | Set-Content "$proj\web\toon.js" -Encoding utf8

# playwright symlink (reuse the shared install)
New-Item -ItemType Directory -Force "$proj\node_modules" | Out-Null
$pwSrc = "D:\pytools\playwright-npm\node_modules\playwright"
if (-not (Test-Path $pwSrc)) {
    # fall back: install playwright into the shared cache once
    New-Item -ItemType Directory -Force "D:\pytools\playwright-npm" | Out-Null
    Push-Location "D:\pytools\playwright-npm"
    npm init -y | Out-Null
    npm install --no-audit --no-fund --silent playwright@1.66.1 | Out-Null
    Pop-Location
}
if (Test-Path "$pwSrc") {
    cmd /c mklink /J "$proj\node_modules\playwright" "$pwSrc" | Out-Null
    cmd /c mklink /J "$proj\node_modules\playwright-core" "D:\pytools\playwright-npm\node_modules\playwright-core" | Out-Null
}

# starter files
"" | Out-File "$proj\script.txt" -Encoding utf8
"# $Slug`r`n`r`nAdd voice.mp3 here, then edit web\story.js for your shots.`r`n" | Out-File "$proj\README.md" -Encoding utf8

Write-Host ""
Write-Host "Scaffolded: $proj" -ForegroundColor Green
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Yellow
Write-Host "  1. Write script → $proj\script.txt"
Write-Host "  2. Record voice → $proj\voice.mp3"
Write-Host "  3. Edit shots   → $proj\web\story.js"
Write-Host "  4. Produce      → .\produce.ps1 $Slug"
