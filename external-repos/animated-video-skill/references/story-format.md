# The story file

A story is one plain text file. Header first, then scenes. `python make.py --story FILE --check` lists every mistake with its line number.

```
title: What If EVERYONE Forgot You for ONE DAY?
alt: second title | third title
thumb: WHO ARE YOU? | you shocked | hallway morning | mom angry point
lang: en
cast:
you = teen boy hair=messy haircolor=#2b2238 skin=tan outfit=jacket color=#2c8f7b color2=#f4ead2 backpack=#d9653b voice=boy
mom = woman hair=bun haircolor=#5a2f2a skin=light outfit=shirt color=#c9446b voice=woman
dog = dog voice=deep

## kitchen morning playful
@ mom left stand happy | you farright stand neutral
> In the kitchen, your mother is making pancakes. {cam wide}
> She turns around. {mom shocked; sfx boom}
mom: Who are you, and why are you in my kitchen? {scared fight; fx impact}
you: Mom, it's me. {confused pointself}
> {show phone "0 contacts"}
```

## Header

| Line | Meaning |
|---|---|
| `title:` / `alt: a \| b` | main title and spare titles |
| `thumb: BIG WORDS \| main character + feeling \| set time \| second character + feeling` | the thumbnail. 2 to 4 big words |
| `lang:` | `en`, `ur` or `hi` (language of the voices) |
| `cast:` | then one line per character: `id = look words`. The main character's id is always `you` |

Look words: `man woman boy girl`, `baby kid teen adult old giant`, `dog cat bird`, `glasses`, `backpack`, and `key=value`:
`hair=` bald cap curly afro hijab short messy spiky long bob bun ponytail side · `haircolor=#hex` · `cap=#hex` · `beard=` full mustache · `skin=` light tan brown dark pale grey green blue · `outfit=` hoodie jacket shirt uniform suit coat kurta dress tee · `color=#hex` `color2=#hex` `pants=#hex` `shoes=#hex` `backpack=#hex` · `scale=1.1`
`voice=` narrator boy girl kid man man2 man3 deep posh irish indian woman woman2 woman3 british indianf granny grandpa squeaky robot evil. Give every speaking character a different one.

## Scenes

`## SET TIME MOOD [rain|snow] [crowd 5]`

- Sets: bedroom living_room kitchen bathroom hallway classroom school_hall school_yard street shop cafe office police hospital park rooftop stage arena forest beach mountain lab void. `void` is an empty colour stage for memories, ideas and lists.
- Times: morning day evening night. Moods (the music): playful calm tense sad epic mystery none.
- `@` line: who is there when the scene opens, separated by `|`. Each: `id position pose feeling`. Positions: farleft left center right farright, or `x=700` (0 to 1920). Leave 300 between people. `@ you bed` puts someone asleep in the bed of `bedroom`.

## Lines

- `> text` is the narrator. `id: text` is a character. Every line needs its own line in the file.
- Tags in `{ }` act on that line; separate several with `;`
  - On a character's own line, bare words act on the speaker: `{angry point}`. On any line, start with an id: `{mom shocked up}`.
  - Moves: `{mom enter right}`, `{mom exit}`, `{you walk 1300}`, `{you run farright}`
  - `{cam close|xclose|medium|wide|two|low|high|tilt [id] [id]}`: optional, the director cuts by itself about every 1.5 seconds
  - `{show PROP "text"}`: a full-screen insert: phone letter sign tv photo clock number card book calendar door key box money trophy heart food ring computer bill. `photo` takes cast ids: `{show photo "mom dad Summer"}`
  - `{sfx NAME}`: whoosh pop boom ding buzz heartbeat knock step slap glass door sparkle fail alarm crowd bark meow thunder ring type riser applause
  - `{fx NAME}`: shake impact speed flash dark confetti sparkle question exclaim glow red
  - `{pause .6}`: silence after the line
- Feelings: neutral happy laugh sad crying angry annoyed shocked scared smug confused tired love determined embarrassed proud sleep dead
- Poses: stand point pointself up cheer shrug think cross hips cover phone call wave fist facepalm reach hold pray slump fight sit crouch lie fly. Gestures and strong feelings wear off by themselves after two or three lines.
