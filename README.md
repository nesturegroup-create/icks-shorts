# Rick's Clips Production System

Single command: script + voice → polished MP4. Everything lives on D:, nothing touches C:.

## One-time setup (already done)

- Python 3.12 + numpy + Pillow → `D:\pytools\venv`
- Node 24 + ffmpeg → system
- Playwright + Chromium → `D:\pytools\playwright-browsers`
- Toon character library (mromidev/claude-animated-shorts) → `D:\pytools\claude-animated-shorts`
- Kit → `D:\ricks-shorts\skill\cartoon-short-kit`

**Hardware WebGL via D3D11 is enabled by default → ~0.93 s/frame** (6x faster than SwiftShader software mode). If something breaks, fall back with `$env:MODE = "soft"` before running `produce.ps1`.

## Daily workflow — make a video

```powershell
# 1. Scaffold a new project (5 sec)
D:\ricks-shorts\engine\new-video.ps1 canning

# 2. Open D:\ricks-shorts\projects\canning\ and
#    - write your script into script.txt
#    - drop your voice recording as voice.mp3
#    - edit web\story.js for shots (or start from templates\story-blank.js)

# 3. Produce (full MP4 with audio)
D:\ricks-shorts\engine\produce.ps1 canning

# or skip audio:
D:\ricks-shorts\engine\produce.ps1 canning -NoVoice

# or resume an interrupted render:
D:\ricks-shorts\engine\produce.ps1 canning -Resume
```

Final MP4 lands in `D:\ricks-shorts\projects\<slug>\out\`.

## Speed table (this machine)

| Mode | s/frame | 15s video | 30s video | 60s video |
|---|---|---|---|---|
| **GPU (default, D3D11)** | 0.93 | 7 min | 14 min | 28 min |
| Soft fallback (SwiftShader) | 5.26 | 40 min | 80 min | 158 min |

## Folder map

```
D:\ricks-shorts\
├── engine\              scripts: config, new-video, produce, render-gpu
├── templates\           story-blank.js for fast scaffolding
├── assets\              put reusable textures, music, SFX here
├── projects\            one folder per video — each is independent
│   ├── bridge\          (the test video, 19.7s soldier story)
│   └── <slug>\          your new ones
└── skill\               the original kit — don't edit, treat as library
```

## Editing story.js (the story file)

Your story is a sequence of SHOTS. Each shot has:
- `a, b` — start/end frame (30 frames = 1 sec)
- `light` — "day" | "golden" | (add more in LIGHTS)
- camera keys in CAMS (position, look, fov)
- actors returned from `actorsAt(f, T)`
- optional FX from `fxAt(f, T)`

Characters available from the kit: `legion` (Roman soldier), `civA`/`civB`/`civC` (civilians), `toga`, `workA`/`workB`, `old`. Add new ones by extending `roman.js` and re-running `new-video.ps1`.

Expressions (FACE): `stern`, `stubborn`, `squint`, `snore`, `shock`, `grin`, `laugh`, `smile`, `nervous`, `neutral`.

## Troubleshooting

**Render fails with "FACE is not defined"** — `web\toon.js` was built from the wrong source. Re-run `new-video.ps1 <slug>` to rebuild it.

**Render is very slow** — hardware WebGL may be disabled. Check `GPU:` line in render output. If it says "swiftshader", your GPU driver is blocklisted. Try `$env:MODE = "soft"` and accept the slower speed.

**Out of disk on C:** — the render ONLY touches D:. If you see C: errors, double-check `. D:\ricks-shorts\engine\config.ps1` ran successfully (it redirects TEMP/npm/pip to D:).

**Audio longer than video** — the audio mix auto-pads video with the last frame held. For a proper match, either shorten the voice or extend the story (edit TOTAL in story.js and add SHOTS).
