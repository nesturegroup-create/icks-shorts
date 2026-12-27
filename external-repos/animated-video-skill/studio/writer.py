"""Writes the story file from one topic. Uses the Claude Code CLI if installed, else the Anthropic API."""
import os, re, shutil, subprocess, sys
from pathlib import Path
from . import story

ROOT = Path(__file__).resolve().parent.parent
MODEL = os.environ.get('STORY_MODEL', 'claude-opus-5-6')
WPM = 212


def ask(system, prompt):
    cli = shutil.which('claude')
    if cli and not os.environ.get('ANTHROPIC_API_KEY'):
        r = subprocess.run([cli, '-p', '--output-format', 'text'], input=system + '\n\n' + prompt, capture_output=True, text=True, encoding='utf8')
        if r.returncode == 0 and r.stdout.strip(): return r.stdout
        raise SystemExit('Claude Code could not answer: ' + (r.stderr or r.stdout)[:400])
    try: import anthropic
    except ImportError: raise SystemExit('Run: pip install anthropic')
    try:
        with anthropic.Anthropic().beta.messages.stream(model=MODEL, max_tokens=64000, system=[{'type': 'text', 'text': system, 'cache_control': {'type': 'ephemeral'}}], output_config={'effort': 'medium'}, betas=['server-side-fallback-2026-07-01'], fallbacks='default', messages=[{'role': 'user', 'content': prompt}]) as s: m = s.get_final_message()
    except (TypeError, anthropic.AuthenticationError): raise SystemExit('No Claude access found.\nEither install Claude Code (https://claude.com/claude-code) and sign in, or set ANTHROPIC_API_KEY.\nOr paste the prompt from PASTE-THIS-PROMPT.md into any Claude chat and save the answer as story.txt.')
    if m.stop_reason != 'end_turn': raise SystemExit(f'Claude stopped early ({m.stop_reason}). Run the command again.')
    return ''.join(b.text for b in m.content if b.type == 'text')


clean = lambda s: re.sub(r'^```\w*\s*$', '', s, flags=re.M).strip()


def write(topic, minutes, lang, out, log=print):
    sysm = 'You write story files for an animated video engine. Follow these two guides exactly.\n\n' + (ROOT / 'references/story-guide.md').read_text(encoding='utf8') + '\n\n' + (ROOT / 'references/story-format.md').read_text(encoding='utf8')
    total = int(minutes * WPM); parts = max(1, round(minutes / 4)); lg = {'en': 'English', 'ur': 'Urdu (Urdu script)', 'hi': 'Hindi (Devanagari)'}.get(lang, lang)
    log(f'Writing the plan for "{topic}" ...')
    plan = ask(sysm, f'Topic: {topic}\nLanguage of all spoken lines: {lg}\nTarget: {minutes} minutes, about {total} spoken words, in {parts} parts.\n\nFirst write ONLY the plan: the twist and the last line of the film, the running gags, then for each part 5-7 scenes with one sentence each. No story lines yet.')
    body = ''
    for i in range(parts):
        log(f'Writing part {i + 1} of {parts} ...')
        body += '\n\n' + clean(ask(sysm, f'Topic: {topic}\nSpoken language: {lg}\n\nPLAN\n{plan}\n\nSTORY SO FAR\n{body or "(nothing yet)"}\n\nWrite part {i + 1} of {parts} now, in the story format, at least {total // parts} spoken words. ' + (f'Start with the header: title, alt, thumb, lang: {lang}, and the full cast for the whole film.' if i == 0 else 'Do not repeat the header or the cast; begin with "## ".') + (' This is the last part: finish the story and land the final line.' if i == parts - 1 else ' Do not end the story yet.') + ' Output only the story text.'))
    st = story.parse(body)
    if st['warn']:
        log(f'Fixing {len(st["warn"])} format mistakes ...'); L = body.splitlines(); bad = {int(m[1]) for w in st['warn'] if (m := re.match(r'line (\d+)', w))}
        fx = ask(sysm, 'These lines have format mistakes. Return each one corrected, as "NUMBER|corrected line", nothing else.\n\n' + '\n'.join(f'{n}|{L[n - 1]}' for n in sorted(bad)) + '\n\nMistakes:\n' + '\n'.join(st['warn']))
        for m in re.finditer(r'^(\d+)\|(.*)$', fx, re.M):
            if int(m[1]) in bad: L[int(m[1]) - 1] = m[2]
        body = '\n'.join(L)
    Path(out).write_text(body.strip() + '\n', encoding='utf8'); return out
