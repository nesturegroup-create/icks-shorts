# Cloud Render Setup — GitHub Actions

Render Rick's Clips videos **on GitHub's free runners** (not your laptop). 60-sec video in **~3-5 min** with 10 parallel workers.

## Why this works

- GitHub Actions: 2000 free minutes/month for private repos (UNLIMITED for public repos)
- Linux runners are **2-3x faster** than your i5-6300U laptop even without GPU
- Matrix strategy runs **up to 20 workers in parallel** → nearly linear speedup
- Each video costs **0 USD** till you hit 2000 min/month (~400 videos/month)

## One-time setup (10 min)

### 1. Install Git for Windows
Already have Bash → Git included. Verify: `git --version`

### 2. Create a GitHub account
https://github.com/signup — free tier is fine

### 3. Create a private repo
On github.com → "+" → "New repository" → name: `ricks-shorts` → Private → Create

### 4. Initialize and push this folder
Open a terminal in `D:\ricks-shorts` and run:

```powershell
cd D:\ricks-shorts
git init
git config user.email "nesturegroup@gmail.com"
git config user.name "Faisal"
git add .
git commit -m "Initial Rick's Clips production setup"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/ricks-shorts.git
git push -u origin main
```

Replace `YOUR_USERNAME` with your GitHub username. Will ask for login the first time.

### 5. Give Actions permission to upload artifacts
Already allowed by default for your own repo. Nothing to do.

## Daily use — render a video in the cloud

### Option A: Browser (easiest)

1. Push your changes: `git add . && git commit -m "new video: canning" && git push`
2. Open your repo on github.com
3. Click **Actions** tab
4. Left sidebar → **Render Rick's Clips video**
5. Click **Run workflow** (top right)
6. Fill in:
   - **slug:** your project folder name (e.g. `bridge`, `canning`)
   - **workers:** `10` (good default, max 20)
   - **crf:** `17` (quality — leave as is)
7. Click **Run workflow** (green button)
8. Wait 3-5 min for 60-sec video
9. Click the completed run → scroll to **Artifacts** section
10. Download `<slug>-final-mp4`

### Option B: Command line (faster)

Install `gh`: https://cli.github.com/
Then:

```powershell
# trigger a render
gh workflow run render.yml -f slug=bridge -f workers=10 -f crf=17

# watch progress
gh run watch

# download the finished MP4
gh run download --name bridge-final-mp4 --dir D:\ricks-shorts\projects\bridge\out
```

## Speed comparison

| Where | 15-sec video | 30-sec video | 60-sec video |
|---|---|---|---|
| Local CPU (SwiftShader) | 40 min | 80 min | 158 min |
| Local GPU (Intel HD 520) | 7 min | 14 min | 28 min |
| **Cloud, 10 workers** | **~1 min** | **~2 min** | **~3-5 min** |
| **Cloud, 20 workers** | **~45 sec** | **~90 sec** | **~2-3 min** |

## What does/doesn't get pushed

### Pushed (committed to GitHub)
- `engine/`, `templates/`, `skill/`, `.github/`
- Each project's `web/`, `render.mjs`, `voice.mp3`, `script.txt`

### NOT pushed (in .gitignore)
- `projects/*/frames/` — rendered intermediates
- `projects/*/out/` — final MP4s (downloaded from Actions)
- `projects/*/node_modules/`
- `reference-frames/` — your scratch frames

Final MP4s live as GitHub artifacts for **30 days**. For permanent storage, download them to `D:\ricks-shorts\projects\<slug>\out\` or push to YouTube.

## Cost after 2000 free minutes

- Private repo: $0.008/minute after free tier → 60-sec video = ~$0.03
- **Public repo:** FREE forever (anyone can see your code though)
- Alternative: switch to a **self-hosted runner** on a cloud VM for unlimited free

## Troubleshooting

**Workflow fails at "Install Playwright"** — Linux runner missing a system lib. The workflow uses `--with-deps` to install them; if this breaks, add `sudo apt-get install -y libnss3 libatk1.0-0 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxrandr2 libgbm1 libasound2 libpango-1.0-0 libcairo2`.

**"No frames found" in encode step** — all 10 workers failed, or the frame upload truncated. Open the matrix run to see which range failed, then rerun that one.

**Fonts look wrong** — Linux doesn't have Windows' default fonts. The engine uses mostly geometric shapes so this usually doesn't matter. If text labels look off, add a `font-family: 'DejaVu Sans'` fallback.

**Out of free minutes** — switch the repo to Public (free unlimited), or use RunPod/Vast.ai GPU rental for ~$0.05/video.

## Next steps I can help with

1. **Initial push to GitHub** — if you want, run the git commands above and I'll help if anything errors
2. **Add more worlds to asset library** — Chinese palace, ship deck, Victorian room (one-time build, 20-50 hrs)
3. **Script → voice → render pipeline** — automate end-to-end with one trigger
