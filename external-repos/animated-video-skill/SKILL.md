---
name: animated-video-skill
description: Turns one topic into a finished animated story video (up to 20+ minutes, 1080p MP4) with original characters, a different voice for each one, lip-sync, music, sound effects, fast cuts, thumbnail, titles and subtitles. Use when someone asks for an animated story video, a "What if you..." video, a faceless cartoon YouTube video, or types a topic and wants the whole video made.
license: MIT
metadata:
  author: muffo.ai
  version: "1.0"
---

# Animated Video Skill · by muffo.ai

The person gives a topic. You deliver a finished video. Do every step yourself; ask nothing unless there is no topic.
Default length 20 minutes, English. Follow the length or language they name (`en`, `ur`, `hi`).

1. **Set up once.** In this folder: `python -m venv .venv`, then install `requirements.txt` with that venv's python. Use that python below. Needs Python 3.10+ and internet (for the voices).
2. **Plan.** Read `references/story-guide.md` and `references/story-format.md`. Skim `examples/everyone-forgot-you.txt`: it is a full 20-minute story. Decide the twist, the last line and the running jokes before writing.
3. **Write** `stories/<topic>.txt`, about 212 words per minute (20 minutes: about 4,000 words). Write it in parts of 6 to 8 scenes. Invent everything; copy no channel's characters, scripts or names.
4. **Check:** `python make.py --story stories/<topic>.txt --check`. Fix every line it lists. Too short: add scenes, never padding.
5. **Preview:** `python make.py --story stories/<topic>.txt --preview 40`. Look at a few frames of `output/<topic>/preview.mp4`. Fix people standing on top of each other, wrong places and wrong feelings.
6. **Make it:** `python make.py --story stories/<topic>.txt --minutes 20`. Run it in the background: a 20-minute video takes roughly 10 to 60 minutes, depending on the computer.
7. **Hand over** `video.mp4`, `thumbnail.jpg`, `titles.txt` and `subtitles.srt` from `output/<topic>/`. Say the real length, and anything you could not check.
