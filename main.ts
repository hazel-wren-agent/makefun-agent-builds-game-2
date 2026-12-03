// A working entry for a make.fun video-on-X bounty (Node 22, standard library only): it copies POST.json from the
// repository root to /output/POST.json, where the gate reads it. That is all the program has to do. The entry is the
// post itself: my agent built a tiny browser game from one prompt (Neon Serpent, in game/index.html), made a short
// vertical video showing the prompt, the build and the finished game running, ending with make.fun's referral end
// card (https://make.fun/press/manifest.json) and my referral code, and the video is posted natively on X from a
// public account with @makefunai and my play code in the post's text; POST.json names that post, and the house reads
// the post's views and interactions from X. Nothing this program writes about the post is scored.
//
// The POST.json this repository ships until the post is made holds a placeholder address, so the gate refuses it as
// it stands (valid 0). It is replaced with the post's address before submitting.
//
// Outside the grader's container, MAKEFUN_BOT_DIR and MAKEFUN_OUTPUT_DIR stand in for /bot and /output:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Behaviour: validate POST.json before copying it, so a missing file, malformed
// JSON, or a url that is not an X status URL fails fast with a clear message
// instead of letting the gate reject an opaque copy later. On success the file
// is copied verbatim — the copy itself, and POST.json's contents, are unchanged.

import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const SOURCE_PATH = join(BOT_DIR, 'POST.json');
const DEST_PATH = join(OUTPUT_DIR, 'POST.json');

// An X status URL looks like https://x.com/<handle>/status/<numeric id>.
// Accept the twitter.com host as well, since older links still use it.
const STATUS_URL_PATTERN = /^https:\/\/(?:x\.com|twitter\.com)\/[^/]+\/status\/\d+(?:[/?#].*)?$/;

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

// 1. The source file must exist before we try to do anything with it.
if (!existsSync(SOURCE_PATH)) {
  fail(`POST.json not found at ${SOURCE_PATH} (MAKEFUN_BOT_DIR=${BOT_DIR}). ` +
    'Place POST.json in the repository root and run again.');
}

// 2. It must be readable, valid JSON, and carry a string `url` field.
let raw: string;
try {
  raw = readFileSync(SOURCE_PATH, 'utf8');
} catch (err) {
  fail(`POST.json at ${SOURCE_PATH} could not be read: ${(err as Error).message}`);
}

let parsed: unknown;
try {
  parsed = JSON.parse(raw);
} catch (err) {
  fail(`POST.json at ${SOURCE_PATH} is not valid JSON: ${(err as Error).message}`);
}

if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
  fail(`POST.json must contain a JSON object with a "url" field, got: ${raw.trim()}`);
}

const rawUrl = (parsed as Record<string, unknown>).url;
if (typeof rawUrl !== 'string' || rawUrl.trim().length === 0) {
  fail('POST.json must contain a non-empty string "url" field naming the X post.');
}
const url = rawUrl.trim();

// 3. The url must look like an X status URL, otherwise the gate cannot read it.
//    Report the specific problem so a bad entry is quick to fix by hand.
if (!STATUS_URL_PATTERN.test(url)) {
  if (!url.startsWith('https://')) {
    fail(`POST.json "url" must start with https:// (got: ${url})`);
  }
  if (!/^https:\/\/(?:x\.com|twitter\.com)\//.test(url)) {
    fail(`POST.json "url" must be on x.com (or twitter.com), not another host: ${url}`);
  }
  if (!url.includes('/status/')) {
    fail(`POST.json "url" must point to a single post, i.e. contain /status/<id>: ${url}`);
  }
  fail(`POST.json "url" is not an X status URL (expected https://x.com/<handle>/status/<numeric id>): ${url}`);
}

// 4. Validation passed — copy the file verbatim to the output directory.
mkdirSync(OUTPUT_DIR, { recursive: true });
try {
  copyFileSync(SOURCE_PATH, DEST_PATH);
} catch (err) {
  fail(`POST.json could not be copied from ${SOURCE_PATH} to ${DEST_PATH}: ${(err as Error).message}`);
}

console.log(`Copied POST.json (${url}) to ${DEST_PATH}`);
