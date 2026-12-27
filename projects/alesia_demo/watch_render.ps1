param(
  [string]$RunId = "52105550691",
  [string]$OutDir = "D:\ricks-shorts\projects\alesia_demo\out"
)
$ErrorActionPreference = "Stop"
if (-not $env:GH_PAT) { Write-Host "ERROR: GH_PAT env var not set"; exit 1 }
$headers = @{
  "Authorization" = "token $env:GH_PAT"
  "Accept" = "application/vnd.github+json"
  "User-Agent" = "alesia-watch"
}
$repo = "nesturegroup-create/icks-shorts"
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
Write-Host "Watching run $RunId..."
$pollCount = 0
while ($true) {
  $pollCount++
  try {
    $run = Invoke-RestMethod -Uri "https://api.github.com/repos/$repo/actions/runs/$RunId" -Headers $headers
  } catch {
    Write-Host "poll error: $($_.Exception.Message)"
    Start-Sleep -Seconds 30
    continue
  }
  Write-Host "[$pollCount] status=$($run.status) conclusion=$($run.conclusion)"
  if ($run.status -eq "completed") {
    if ($run.conclusion -ne "success") {
      Write-Host "WORKFLOW FAILED: $($run.conclusion)"
      exit 1
    }
    Write-Host "DONE. Finding artifact..."
    break
  }
  Start-Sleep -Seconds 20
}
$arts = Invoke-RestMethod -Uri "https://api.github.com/repos/$repo/actions/runs/$RunId/artifacts" -Headers $headers
$mp4Art = $arts.artifacts | Where-Object { $_.name -eq "alesia_demo-final-mp4" } | Select-Object -First 1
if (-not $mp4Art) {
  Write-Host "No MP4 artifact. Available:"
  $arts.artifacts | ForEach-Object { Write-Host "  - $($_.name)" }
  exit 1
}
Write-Host "Downloading $($mp4Art.name) ($([math]::Round($mp4Art.size_in_bytes/1MB,1)) MB)..."
$zipPath = "$OutDir\alesia_final.zip"
Invoke-WebRequest -Uri $mp4Art.archive_download_url -Headers $headers -OutFile $zipPath -UseBasicParsing
Expand-Archive -Path $zipPath -DestinationPath $OutDir -Force
Remove-Item $zipPath
Write-Host "Done."
Get-ChildItem $OutDir -File | Select-Object Name, @{N='MB';E={[math]::Round($_.Length/1MB,1)}}
