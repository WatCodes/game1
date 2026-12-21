# The video factory and auto-poster

Decided 2026-12-20. Wyatt approves twice — the script, then the finished video —
and everything between and after runs on its own.

```
Mon 08:00  drafts      Claude drafts 3 posts into the Content Desk (marketing skill)
            ↓ Wyatt approves a script → video.status "queued"
Mon/Wed/Fri 09:00  factory   capture gameplay → Astra edits → upload to the Desk
            ↓ Wyatt approves the video → video.status "approved"
Tue/Thu/Sat 12:00  poster    the oldest approved video → YouTube (+ TikTok, Instagram)
```

All three are Claude Code scheduled tasks on this Mac, so they run when the Mac
is awake and the Claude app is open.

## The pieces

| Piece | File | What it does |
|---|---|---|
| Recorder | `marketing/factory/capture.ts` | Plays scripted moments in the real web build (Playwright, 1080×1920) from saves built by the real engine. `list` shows the scenes. |
| Editor | `marketing/factory/make-video.ts` + `STYLE.md` | Builds a job folder in `marketing/out/<id>/` and runs **Astra 6.3** headless through the Codex CLI bundled in the ChatGPT app (`codex exec -m gpt-6.3-astra`, sandboxed to the job folder, billed to the ChatGPT plan). Astra cuts `final.mp4` with ffmpeg; the script checks it with ffprobe. |
| Poster | `marketing/poster/youtube.ts` | Uploads a Short through the YouTube Data API. |
| Desk | Content Desk artifact | Shows each video for approval; stores the asset id, links and state in `drafts/<id>.video`. |

**Rules baked in:** gameplay shown as gameplay is always real footage (STYLE.md
rule 1); a Gemini clip is only ever the hook and is posted with YouTube's
"altered or synthetic content" flag; nothing posts without Wyatt's video
approval; Reddit stays copy-and-post-yourself (r/incremental_games bans
automated self-promotion).

## The drop folder — `game1/marketing/inbox/`

- **`<draft id>.mp4`** — an optional Gemini hook. The Desk shows the prompt to
  paste into Gemini (AI Pro: 3 videos a day). Drop it in before the next
  factory run, or the video uses gameplay only.
- **`<draft id>/`** — your own footage, e.g. the real Walter. A script that
  calls for the real Walter waits ("needs your footage") until this folder
  exists.
- **`marketing/audio/`** — optional royalty-free music for Astra to use.

## One-time setup (Wyatt)

### YouTube (about 10 minutes)
1. console.cloud.google.com → new project "Electric Cats Poster".
2. APIs & Services → Library → **YouTube Data API v3** → Enable.
3. OAuth consent screen → External → add yourself as a **test user**.
4. Credentials → Create credentials → OAuth client ID → **Desktop app** →
   Download JSON → save it as `~/.config/electric-cats/youtube-client.json`.
5. In Terminal: `cd ~/game1 && npx tsx marketing/poster/youtube.ts auth`, and
   sign in with the channel's Google account in the browser that opens.

**Uploads from a new API project are locked to Private** until Google audits
it. Apply via the "YouTube API Services – Audit and Quota Extension Form"
once the first upload works; until then each Short needs one tap in YouTube
Studio to make it public.

### TikTok and Instagram (later)
- **TikTok:** a TikTok for Developers app with the Content Posting API. Until
  TikTok audits it, API posts are private-only; the poster will upload as
  drafts you publish from the app.
- **Instagram:** a Business or Creator account linked to a Facebook Page, and a
  Meta developer app with `instagram_content_publish`.

### Gemini, fully automatic (optional)
The AI Pro plan's Veo quota only works in the Gemini app. To skip the manual
hook step, claim AI Pro's monthly Google Cloud credits in AI Studio, enable
billing (Google requires a $5 prepay), and create an API key. Veo via the API
is billed per second of video, so keep hooks to 4–6 s on the Lite tier.

## Running by hand

```bash
npx tsx marketing/factory/capture.ts list
npx tsx marketing/factory/make-video.ts marketing/out/<id>/brief.json
npx tsx marketing/poster/youtube.ts upload marketing/out/<id>/final.mp4 marketing/out/<id>/brief.json
```

Requires `npm run build` first (the recorder plays `dist/`) and ffmpeg
(`brew install ffmpeg`). Playwright is a dev dependency only for this.
