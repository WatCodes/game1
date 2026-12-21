/**
 * Upload a finished video to YouTube as a Short (docs/MARKETING_FACTORY.md).
 *
 *   npx tsx marketing/poster/youtube.ts auth
 *   npx tsx marketing/poster/youtube.ts upload <final.mp4> <brief.json> [--synthetic]
 *
 * One-time setup is Wyatt's: a Google Cloud project with the YouTube Data API
 * v3 enabled, and an OAuth client of type "Desktop app" whose JSON is saved as
 * ~/.config/electric-cats/youtube-client.json. `auth` then opens Google's own
 * sign-in in the browser — the password never passes through this script — and
 * keeps only the refresh token, in ~/.config/electric-cats/youtube-token.json
 * (mode 600, outside the repo).
 *
 * Note: until Google audits the API project, uploads from it are locked to
 * Private. The upload still succeeds; the result says so.
 */
import { createServer } from 'node:http';
import { chmodSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';

const DIR = join(homedir(), '.config/electric-cats');
const CLIENT = join(DIR, 'youtube-client.json');
const TOKEN = join(DIR, 'youtube-token.json');
const SCOPE = 'https://www.googleapis.com/auth/youtube.upload';
const PORT = 8765;
const REDIRECT = `http://127.0.0.1:${PORT}/oauth`;

interface Client { client_id: string; client_secret: string }

function client(): Client {
  if (!existsSync(CLIENT)) throw new Error(`Missing ${CLIENT} — see docs/MARKETING_FACTORY.md, "YouTube setup".`);
  const raw = JSON.parse(readFileSync(CLIENT, 'utf8')) as { installed?: Client; web?: Client };
  const c = raw.installed ?? raw.web;
  if (!c?.client_id || !c.client_secret) throw new Error(`${CLIENT} isn't an OAuth client file`);
  return c;
}

async function tokenRequest(params: Record<string, string>): Promise<Record<string, string>> {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params),
  });
  const j = (await r.json()) as Record<string, string>;
  if (!r.ok) throw new Error(`Google token error: ${j.error_description ?? j.error ?? r.status}`);
  return j;
}

async function auth(): Promise<void> {
  const c = client();
  const url =
    'https://accounts.google.com/o/oauth2/v2/auth?' +
    new URLSearchParams({ client_id: c.client_id, redirect_uri: REDIRECT, response_type: 'code', scope: SCOPE, access_type: 'offline', prompt: 'consent' });
  const code = await new Promise<string>((resolve, reject) => {
    const server = createServer((req, res) => {
      const q = new URL(req.url ?? '/', REDIRECT).searchParams;
      res.end(q.get('code') ? 'Signed in — you can close this tab.' : 'Sign-in failed — check the terminal.');
      server.close();
      q.get('code') ? resolve(q.get('code')!) : reject(new Error(q.get('error') ?? 'no code'));
    }).listen(PORT, '127.0.0.1');
    console.log(`Opening Google sign-in. If nothing opens, visit:\n${url}`);
    execFile('open', [url]);
  });
  const t = await tokenRequest({ code, client_id: c.client_id, client_secret: c.client_secret, redirect_uri: REDIRECT, grant_type: 'authorization_code' });
  if (!t.refresh_token) throw new Error('Google returned no refresh token — run auth again.');
  mkdirSync(DIR, { recursive: true });
  writeFileSync(TOKEN, JSON.stringify({ refresh_token: t.refresh_token }));
  chmodSync(TOKEN, 0o600);
  console.log('YouTube connected.');
}

async function accessToken(): Promise<string> {
  if (!existsSync(TOKEN)) throw new Error('YouTube not connected — run: npx tsx marketing/poster/youtube.ts auth');
  const c = client();
  const { refresh_token } = JSON.parse(readFileSync(TOKEN, 'utf8')) as { refresh_token: string };
  return (await tokenRequest({ refresh_token, client_id: c.client_id, client_secret: c.client_secret, grant_type: 'refresh_token' })).access_token;
}

export interface UploadResult { id: string; url: string; privacy: string }

export async function uploadShort(file: string, brief: { title?: string; caption?: string; hashtags?: string }, synthetic: boolean): Promise<UploadResult> {
  const token = await accessToken();
  const tags = (brief.hashtags ?? '').split(/\s+/).filter((h) => h.startsWith('#'));
  // "#Shorts" in the title or description is what files a vertical video as a Short.
  const title = `${(brief.caption ?? brief.title ?? 'Electric Cats').replace(/\s*#\S+/g, '').slice(0, 90)} #Shorts`;
  const description = [brief.caption ?? '', tags.join(' '), 'Electric Cats: Idle Tycoon — free on iPhone: https://apps.apple.com/us/app/electric-cats-idle-tycoon/id6795242247'].filter(Boolean).join('\n\n');
  const meta = {
    snippet: { title, description, tags: tags.map((t) => t.slice(1)), categoryId: '20' }, // 20 = Gaming
    status: { privacyStatus: 'public', selfDeclaredMadeForKids: false, containsSyntheticMedia: synthetic },
  };
  const size = statSync(file).size;
  const start = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'x-upload-content-type': 'video/mp4', 'x-upload-content-length': String(size) },
    body: JSON.stringify(meta),
  });
  const location = start.headers.get('location');
  if (!start.ok || !location) throw new Error(`YouTube refused the upload: ${start.status} ${await start.text()}`);
  const put = await fetch(location, { method: 'PUT', headers: { 'content-type': 'video/mp4', 'content-length': String(size) }, body: readFileSync(file) });
  const v = (await put.json()) as { id?: string; status?: { privacyStatus?: string }; error?: { message: string } };
  if (!put.ok || !v.id) throw new Error(`YouTube upload failed: ${v.error?.message ?? put.status}`);
  return { id: v.id, url: `https://youtube.com/shorts/${v.id}`, privacy: v.status?.privacyStatus ?? 'unknown' };
}

const [cmd, file, briefPath, flag] = process.argv.slice(2);
if (cmd === 'auth') {
  auth().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
} else if (cmd === 'upload' && file && briefPath) {
  uploadShort(file, JSON.parse(readFileSync(briefPath, 'utf8')), flag === '--synthetic').then(
    (r) => console.log(`POSTED ${JSON.stringify(r)}`),
    (e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); },
  );
} else if (cmd) {
  console.error('usage: youtube.ts auth | upload <final.mp4> <brief.json> [--synthetic]');
  process.exit(1);
}
