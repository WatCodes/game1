# Electric Cats — video edit brief (read by Astra)

You are editing one short vertical video for TikTok, Instagram Reels and
YouTube Shorts. Everything you need is in this folder:

- `brief.json` — the approved post: `hook`, `script` (numbered shots with
  timings and on-screen text), `caption`, `pillar`.
- `clips/*.webm` — **real gameplay**, 1080×1920, silent, recorded from the game.
  `clips/index.json` says what each one shows.
- `gemini.mp4`/`.mov` (only sometimes) — an AI-generated hook shot. Use it only
  in the first 3 seconds, as the hook, and never as if it were gameplay.
- `footage/` (only sometimes) — Wyatt's own phone footage, usually of Walter,
  his real cat. Use it where the script calls for the real Walter. Crop to
  9:16 around the cat; never speed it up past 1.25×.
- `audio/` (only sometimes) — royalty-free music or sound effects you may use.

Render **`final.mp4`** with ffmpeg (on PATH), then stop.

## Hard rules

1. **Never fake gameplay.** Anything presented as the game must come from
   `clips/`. Don't redraw, re-colour or invent UI, numbers or features.
2. **1080×1920, H.264 + AAC, 30 fps, 15–35 seconds.** `-movflags +faststart`.
3. **Captions must be readable on a phone.** Bold sans-serif, white with a
   dark outline or a dark rounded box, at least 64 px tall, inside the safe area
   (no text in the top 220 px or bottom 420 px — the apps cover those).
4. **The hook is on screen in the first second** and gone by second 3.
5. **End card (last ~2 s):** "Electric Cats: Idle Tycoon — free on iPhone".
   No prices, no "download now!!!", no fake urgency.
6. Never claim anything not in `brief.json` or visible in the clips.

## Style

- Fast but readable: cut every 1.5–3 s, punch in (1.1–1.25× zoom) on the
  satisfying moment of a clip — the buy, the flash, the cinematic.
- Speed up the boring middle of a clip (1.5–2×), never the payoff.
- Warm, a little dry — a student dev and his cat, not a brand. Lowercase-ish
  captions are fine.
- Sound: if `audio/` has music, use it under everything at a sensible level.
  If not, add a soft synthesized tick (ffmpeg `sine`, ~40 ms, 1200–1800 Hz) on
  each cut and on each purchase moment, and keep the rest quiet — the poster
  can't add trending sounds through the APIs, so silence beats bad audio.

## When you finish

Write `edit-notes.md`: the shot list you actually used (clip, in/out, speed),
the caption text, and anything from the brief you couldn't do and why. Then
verify with `ffprobe` that `final.mp4` meets rule 2, and fix it if not.
