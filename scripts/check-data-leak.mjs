#!/usr/bin/env node
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const FORBIDDEN_PATTERN =
  /^data\/|(^|\/)(stl-hackathon-2026-grid-starter|meta\/|series\.csv|\.local-data\/|packs\/local-)|\.(zst|jsonl|parquet|sqlite|duckdb)$/i;

const MAX_DEMO_CLIPS = 5;
const MAX_CLIP_DURATION_SEC = 95;

function runGit(cmd) {
  try {
    return execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

const tracked = runGit('git ls-files');
const staged = runGit('git diff --cached --name-only');
const combined = Array.from(new Set([...tracked, ...staged]));

const violations = combined.filter((file) => FORBIDDEN_PATTERN.test(file));
if (violations.length > 0) {
  console.error('[check:data] FAIL — Prohibited GRID data files tracked or staged in Git:');
  for (const v of violations) console.error(`  - ${v}`);
  process.exit(1);
}

// Verify hosted demo-pack.json stays strictly within LICENSE.md §4(b) excerpt limits
const demoPackPath = path.resolve('web/public/demo-pack.json');
if (fs.existsSync(demoPackPath)) {
  const raw = fs.readFileSync(demoPackPath, 'utf8');
  const pack = JSON.parse(raw);
  const clips = Array.isArray(pack.clips) ? pack.clips : [];
  if (clips.length > MAX_DEMO_CLIPS) {
    console.error(
      `[check:data] FAIL — demo-pack.json contains ${clips.length} clips (max ${MAX_DEMO_CLIPS} permitted for §4(b) excerpt).`,
    );
    process.exit(1);
  }
  for (const clip of clips) {
    const dur = (clip.endSec ?? 0) - (clip.startSec ?? 0);
    if (dur > MAX_CLIP_DURATION_SEC) {
      console.error(
        `[check:data] FAIL — demo clip ${clip.clipId} duration ${dur}s exceeds §4(b) cap (${MAX_CLIP_DURATION_SEC}s).`,
      );
      process.exit(1);
    }
  }
  if (!String(pack.licenseNotice || '').includes('GRID') || !String(pack.licenseNotice || '').includes('Riot Games')) {
    console.error('[check:data] FAIL — demo-pack.json missing required GRID / Riot Games attribution notice.');
    process.exit(1);
  }
  console.log(
    `[check:data] PASS — 0 GRID data leaks in Git (${combined.length} tracked/staged files); demo-pack.json verified (${clips.length} curated <=95s excerpts, ${Math.round(raw.length / 1024)} KB).`,
  );
} else {
  console.log(
    `[check:data] PASS — 0 GRID data leaks in Git (${combined.length} tracked/staged files); demo-pack.json not generated yet.`,
  );
}
