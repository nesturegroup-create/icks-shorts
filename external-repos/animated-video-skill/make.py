#!/usr/bin/env python
"""Topic in, finished animated video out.   by muffo.ai

  python make.py "What if everyone forgot you?"          write + voice + animate + edit (20 minutes long)
  python make.py --story my_story.txt                     skip the writing, use your own story file
  python make.py --story my_story.txt --preview 40        first 40 seconds only
  python make.py --story my_story.txt --check             word count, length estimate and mistakes, no render
"""
import argparse, json, os, re, subprocess, sys, time, wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent
if hasattr(sys.stdout, 'reconfigure'): sys.stdout.reconfigure(encoding='utf8')


def _ensure_libegl():
    """Install libEGL on Linux if skia-python can't find it. GitHub Actions runners have passwordless sudo."""
    if sys.platform != 'linux': return
    import ctypes.util
    if ctypes.util.find_library('EGL'): return
    try:
        print('[cloud-bootstrap] Installing libEGL system deps...', flush=True)
        subprocess.run(['sudo', 'apt-get', 'install', '-y', '-qq',
                        'libegl1', 'libglx0', 'libopengl0', 'libfontconfig1'],
                       check=True, timeout=120)
        print('[cloud-bootstrap] Done.', flush=True)
    except Exception as e:
        print(f'[cloud-bootstrap] warning: {e}', flush=True)


_ensure_libegl()


def stamp(t): return '%02d:%02d:%02d,%03d' % (t // 3600, t % 3600 // 60, t % 60, t % 1 * 1000)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('topic', nargs='?'); p.add_argument('--story'); p.add_argument('--minutes', type=float, default=20); p.add_argument('--lang', default='en', help='en, ur or hi'); p.add_argument('--out', help='folder for the results')
    p.add_argument('--preview', type=float, help='render only the first N seconds'); p.add_argument('--start', type=float, default=0, help='with --preview: start at this second'); p.add_argument('--natural', action='store_true', help='do not stretch or squeeze to --minutes'); p.add_argument('--workers', type=int); p.add_argument('--check', action='store_true')
    a = p.parse_args()
    if not a.topic and not a.story: p.print_help(); return 1
    from studio import story, director, render, thumb, writer
    name = re.sub(r'[^\w]+', '-', (a.topic or Path(a.story).stem).lower()).strip('-')[:50] or 'video'; out = Path(a.out or ROOT / 'output' / name); out.mkdir(parents=True, exist_ok=True); t0 = time.time()
    if not a.story:
        a.story = str(out / 'story.txt')
        if Path(a.story).exists(): print('Using the story already written:', a.story)
        else: writer.write(a.topic, a.minutes, a.lang, a.story)
    st = story.parse(Path(a.story).read_text(encoding='utf-8-sig')); n = story.count(st)
    print(f'"{st["title"]}"  {len(st["scenes"])} scenes, {len(st["cast"])} characters, {n} words, about {n / writer.WPM:.1f} minutes')
    for w in st['warn']: print('  !', w)
    if a.check: return 1 if st['warn'] else 0
    if not n: print('Nothing to say in this story file.'); return 1
    print('1/4 Voices'); tl, data = director.build(st, None if a.natural else a.minutes * 60, str(ROOT / 'cache'))
    m, s = divmod(tl['dur'], 60); print(f'  length {int(m)}:{s:04.1f}, {len(tl["shots"])} shots, one every {tl["dur"] / len(tl["shots"]):.2f} s')
    if not a.natural and abs(tl['dur'] / 60 / a.minutes - 1) > .03: print(f'  ! The story is too {"short" if tl["dur"] < a.minutes * 60 else "long"} for {a.minutes:g} minutes. {"Add" if tl["dur"] < a.minutes * 60 else "Cut"} about {abs(a.minutes - tl["dur"] / 60) * writer.WPM:.0f} words, or pass --minutes {tl["dur"] / 60:.0f}.')
    print('2/4 Music and sound'); mixd = director.mix(tl, data); wav = out / 'audio.wav'
    with wave.open(str(wav), 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(44100); w.writeframes((mixd * 32767).astype('<i2').tobytes())
    tp = out / 'timeline.json'; tp.write_text(json.dumps(tl), encoding='utf8'); fin = out / ('preview.mp4' if a.preview else 'video.mp4')
    print('3/4 Animation'); f0 = int(a.start * 24) if a.preview else None; render.video(str(tp), str(wav), str(fin), a.workers, f0, (f0 or 0) + int(a.preview * 24) if a.preview else None)
    print('4/4 Thumbnail, titles, subtitles'); thumb.make(st, str(out / 'thumbnail.jpg'))
    (out / 'subtitles.srt').write_text(''.join(f'{i}\n{stamp(x)} --> {stamp(y)}\n{q}\n\n' for i, (x, y, q) in enumerate(tl['subs'], 1)), encoding='utf8'); (out / 'titles.txt').write_text('\n'.join([st['title']] + st['alt']) + '\n', encoding='utf8'); wav.unlink()
    print(f'\nDone in {(time.time() - t0) / 60:.1f} minutes: {fin}'); return 0


if __name__ == '__main__': sys.exit(main())
