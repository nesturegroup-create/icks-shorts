# Animated Video Skill · by [muffo.ai](https://www.instagram.com/muffo.ai)

**Write a topic. Get a full animated story video.**
Script, characters, a different voice for each one, lip-sync, music, sound effects, fast cuts, thumbnail, titles and subtitles. 20 minutes long by default, 1080p MP4.

![Frames from the example video](docs/frames.jpg)

Every character and place is drawn by code, so there are no image or video credits to buy. Voices, music and sound effects are free too.

## Make a video

### Way 1: Claude Code (best results)

Paste this into [Claude Code](https://claude.com/claude-code) and change the topic:

```
Install this skill and use it: https://github.com/muffoai/animated-video-skill
Make a full animated story video on this topic: What if everyone forgot you for one day?
Script, scenes, voices, animation and edit: all by the skill. 20 minutes. Give me the final MP4 and the thumbnail.
```

### Way 2: One click

1. Install [Python 3.10 or newer](https://www.python.org/downloads/) (on Windows tick **Add to PATH**).
2. [Download this repo](https://github.com/muffoai/animated-video-skill/archive/refs/heads/main.zip) and unzip it.
3. Windows: double-click `make-video.bat`. Mac or Linux: `bash make-video.sh`.
4. Type your topic.

The story is written by Claude, so this way needs [Claude Code](https://claude.com/claude-code) installed and signed in, or an `ANTHROPIC_API_KEY` ([get one](https://platform.claude.com/)). An API key is billed by Anthropic.

### Way 3: Any AI chat, no key

Use the prompt in [PASTE-THIS-PROMPT.md](PASTE-THIS-PROMPT.md), save the answer as `story.txt`, then:

```
python make.py --story story.txt
```

## Try it now without any AI

```
git clone https://github.com/muffoai/animated-video-skill
cd animated-video-skill
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python make.py --story examples/short-test.txt --natural
```

On Mac or Linux use `.venv/bin/python`. For the full 20-minute example use `--story examples/everyone-forgot-you.txt`.

## What you get

In `output/<your topic>/`:

| File | |
|---|---|
| `video.mp4` | the finished film, 1920x1080, 24 fps |
| `thumbnail.jpg` | 1280x720 |
| `titles.txt` | the title and spare titles |
| `subtitles.srt` | upload these to YouTube |
| `story.txt` | the script. Edit it and run again; unchanged lines keep their voices |

## Options

| | |
|---|---|
| `--minutes 10` | another length |
| `--lang ur` or `hi` | Urdu or Hindi voices (beta: on-screen words look best in English letters) |
| `--preview 40` | only the first 40 seconds |
| `--check` | word count, length and mistakes, no video |
| `--natural` | keep the story's own length |
| `--workers 4` | use fewer processor cores |

23 places, 4 times of day, 18 feelings, 26 poses, 21 voices, 20 props and 22 sounds: all listed in [references/story-format.md](references/story-format.md). How the stories are built: [references/story-guide.md](references/story-guide.md).

## Good to know

- A 20-minute video takes roughly 10 to 60 minutes to make, depending on your computer. You can use the computer meanwhile.
- Internet is needed for the voices. They come from Microsoft Edge's online read-aloud service through [edge-tts](https://github.com/rany2/edge-tts), an unofficial tool: check Microsoft's terms before you use the voices commercially.
- Read the script before you publish. YouTube does not pay for mass-produced, repetitive videos, so make each story your own.
- The characters are original. Do not use this to copy another channel's characters, name or thumbnails.

MIT License.
