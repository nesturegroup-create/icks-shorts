# Stitch frames to MP4
param(
  [string]$Dir = "out\jpg",
  [string]$Out = "out\tyre.mp4",
  [int]$Fps = 30
)
Write-Host "Stitching $Dir -> $Out at $Fps fps"
& ffmpeg -y -framerate $Fps -i "$Dir\f%05d.jpg" -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -movflags +faststart $Out
Write-Host "Done: $Out"
