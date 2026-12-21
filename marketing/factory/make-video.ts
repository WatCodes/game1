/**
 * Turn one approved Content Desk draft into a finished vertical video.
 *
 *   npx tsx marketing/factory/make-video.ts <brief.json>
 *
 * 1. Record the gameplay scenes the brief needs (capture.ts).
 * 2. Pick up a Gemini hook clip from marketing/inbox/<id>.mp4|.mov, if one is
 *    there (the drop folder — see docs/MARKETING_FACTORY.md).
 * 3. Hand the folder to Astra (Codex CLI, headless, sandboxed to the job
 *    folder) with STYLE.md as the brief; it renders final.mp4 with ffmpeg.
 * 4. Check the result with ffprobe. Print the path on success.
 *
 * Output: marketing/out/<id>/final.mp4 (+ edit-notes.md). Nothing is posted.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCENES, capture } from './capture';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const CODEX = '/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex';
const MODEL = 'gpt-6.3-astra';
const PATH = `/usr/local/bin:/opt/homebrew/bin:${process.env.PATH ?? ''}`;

export interface Brief {
  id: string;
  hook: string;
  script: string;
  caption?: string;
  pillar?: string;
  scenes?: string[]; // capture.ts scene ids; inferred from the script when absent
  redoNotes?: string; // Wyatt's notes when he sent the last cut back
}

/** A script that shoots the real Walter can't be made from gameplay alone. */
export function needsOwnFootage(b: Brief): boolean {
  return /real walter|close-up of (real )?walter|over real walter/i.test(`${b.hook} ${b.script}`);
}

/** Scenes a script talks about, by keyword. Always at least two. */
export function scenesFor(b: Brief): string[] {
  if (b.scenes?.length) return b.scenes.filter((s) => s in SCENES);
  const text = `${b.hook} ${b.script}`.toLowerCase();
  const picks = new Set<string>();
  if (/walter|tuxedo|boop|pet/.test(text)) picks.add('walter');
  if (/altar|lightning|zeus|channel|bolt/.test(text)) picks.add('altar');
  if (/ascen|cinematic|new age|next era/.test(text)) picks.add('ascend');
  if (/athens|galaxy|eras?\b|ages?\b|kardashev|aether/.test(text)) picks.add('eras');
  if (/pantheon|gift|gods/.test(text)) picks.add('pantheon');
  if (/buy|spree|upgrade|number|satisf/.test(text) || picks.size < 2) picks.add('buy-spree');
  if (picks.size < 2) picks.add('altar');
  return [...picks];
}

function ffprobe(file: string): { width: number; height: number; seconds: number; audio: boolean } {
  const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height:format=duration', '-of', 'json', file], {
    env: { ...process.env, PATH },
  }).toString();
  const j = JSON.parse(out) as { streams: { codec_type: string; width?: number; height?: number }[]; format: { duration: string } };
  const v = j.streams.find((s) => s.codec_type === 'video');
  return { width: v?.width ?? 0, height: v?.height ?? 0, seconds: Number(j.format.duration), audio: j.streams.some((s) => s.codec_type === 'audio') };
}

export async function makeVideo(brief: Brief): Promise<string> {
  if (!/^[\w-]+$/.test(brief.id)) throw new Error(`Bad brief id "${brief.id}"`);
  const job = join(ROOT, 'marketing/out', brief.id);
  mkdirSync(join(job, 'clips'), { recursive: true });
  writeFileSync(join(job, 'brief.json'), JSON.stringify(brief, null, 2));
  copyFileSync(join(ROOT, 'marketing/factory/STYLE.md'), join(job, 'STYLE.md'));

  const scenes = scenesFor(brief);
  const index: Record<string, string> = {};
  for (const id of scenes) {
    const file = join(job, 'clips', `${id}.webm`);
    if (!existsSync(file)) await capture(id, file);
    index[`${id}.webm`] = SCENES[id].desc;
  }
  writeFileSync(join(job, 'clips/index.json'), JSON.stringify(index, null, 2));

  // The drop folder: <id>.mp4|.mov is a Gemini hook; a folder <id>/ holds
  // Wyatt's own camera footage (Walter), used as the script says.
  const inbox = join(ROOT, 'marketing/inbox');
  for (const ext of ['mp4', 'mov']) {
    const hook = join(inbox, `${brief.id}.${ext}`);
    if (existsSync(hook)) copyFileSync(hook, join(job, `gemini.${ext}`));
  }
  const own = join(inbox, brief.id);
  if (existsSync(own)) {
    mkdirSync(join(job, 'footage'), { recursive: true });
    for (const f of readdirSync(own)) if (/\.(mp4|mov|m4v|jpe?g|png|heic)$/i.test(f)) copyFileSync(join(own, f), join(job, 'footage', f));
  }
  if (needsOwnFootage(brief) && !existsSync(join(job, 'footage'))) {
    throw new Error(`needs your footage: put clips in marketing/inbox/${brief.id}/`);
  }
  const audioSrc = join(ROOT, 'marketing/audio');
  if (existsSync(audioSrc) && readdirSync(audioSrc).length) {
    mkdirSync(join(job, 'audio'), { recursive: true });
    for (const f of readdirSync(audioSrc)) copyFileSync(join(audioSrc, f), join(job, 'audio', f));
  }

  const prompt =
    'Read STYLE.md and follow it exactly to edit brief.json into final.mp4 using the clips in this folder. Work only inside this folder.' +
    (brief.redoNotes ? ` This is a redo: the last cut was sent back with these notes from Wyatt, which take priority over the brief: ${brief.redoNotes}` : '');
  const run = spawnSync(
    CODEX,
    ['exec', '-m', MODEL, '-s', 'workspace-write', '-C', job, '--skip-git-repo-check', '--ephemeral', '-o', join(job, 'astra-last-message.txt'), prompt],
    { stdio: 'inherit', env: { ...process.env, PATH }, timeout: 45 * 60_000 },
  );
  if (run.status !== 0) throw new Error(`Astra exited with ${run.status ?? run.signal}`);

  const final = join(job, 'final.mp4');
  if (!existsSync(final)) throw new Error('Astra finished without writing final.mp4 — see astra-last-message.txt');
  const p = ffprobe(final);
  const problems = [
    p.width !== 1080 || p.height !== 1920 ? `size ${p.width}×${p.height}` : '',
    p.seconds < 10 || p.seconds > 60 ? `length ${p.seconds.toFixed(1)}s` : '',
  ].filter(Boolean);
  if (problems.length) throw new Error(`final.mp4 is off-spec: ${problems.join(', ')}`);
  return final;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = process.argv[2];
  if (!file) {
    console.error('usage: make-video.ts <brief.json>');
    process.exit(1);
  }
  makeVideo(JSON.parse(readFileSync(file, 'utf8')) as Brief).then(
    (out) => console.log(`VIDEO ${out}`),
    (e) => {
      console.error(e instanceof Error ? e.message : e);
      process.exit(1);
    },
  );
}
