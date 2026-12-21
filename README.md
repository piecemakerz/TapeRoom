# TapeRoom

**Turn 40h of LoL VODs into 60-second interactive 2D turning-point replays & Fearless Draft bans — built on 745 official GRID pro series.**

> **Live Zero-Install Demo:** https://piecemakerz.github.io/TapeRoom/ · **Repository:** https://github.com/piecemakerz/TapeRoom

Built for the **Cloud9 × JetBrains: Sky's The Limit Hackathon 2026** (**Category 2: League of Legends Macro Scouting & Draft Management** + **Best AI-Powered Workflow Story** bonus prize).

![TapeRoom 8-second 2D Tactical Replay and Fearless Draft Preview](docs/assets/taperoom-demo-8s.gif)

---

## Why TapeRoom?

Most LoL scouting and draft tools stop at static pre-14-minute heatmaps, win-rate spreadsheets, or disconnected champion pick tables. Coaches still spend hours scrubbing VODs to answer two questions before a Bo3/Bo5 series:

1. **Where — and why — does this opponent actually collapse after 14:00?**
2. **Which Fearless bans and role pools punish that exact pattern across Games 1–5?**

**TapeRoom** connects both into one persistent broadcast workspace:

1. **60-Second 2D Tactical Film Room (`14:00+`):** Streams official GRID LoL `.jsonl.zst` telemetry (10-player simultaneous `{x, y}` coordinates every ~3s, `netWorth`, `baronPowerPlays`, `forwardPercentage`, `visionScore`, 30 exact-coordinate turrets, Dragon/Baron/Elder/Tower events) to auto-cut decisive 60-second inflection clips. Includes original memoized vector terrain, geometric role glyphs, 14-second time-decaying trails with teleport/death discontinuity breaks, 10 reachable side-lineup player inspectors with live pit distance vectors, off-fight `-15s` setup staging readouts, and one-click Beat Navigation (`Setup −15s · Break · Flip → Blue/Red · End`) on a split Blue↔Red gold reversal graph.
2. **Linked Fearless Bo3/Bo5 Counter-Draft Studio:** Keeps the 2D film mounted beside the draft board so coaches can toggle `Bo3`/`Bo5`, separate manual locks from optional simulated picks, distinguish **Cloud9 self-scout ban risks** from **opponent target bans** (with transparent historical formula disclosure), and export 1-click Markdown or clean `@media print` 1-page Coach Briefs.

---

## Visual Tour

| 1. 60-Second 2D Film Room | 2. Crowded Telemetry & −15s Pit Setup |
| :---: | :---: |
| ![60-Second 2D Film Room](docs/assets/slide-1-film-room.png) | ![Player Telemetry and Setup](docs/assets/slide-2-flip-telemetry.png) |

| 3. Linked Fearless Bo3/Bo5 & Print Brief | 4. Python 3.14 Pipeline & PyCharm Air Workflow |
| :---: | :---: |
| ![Linked Fearless War Room and Print Brief](docs/assets/slide-3-fearless-draft.png) | ![Pipeline Architecture and JetBrains Air](docs/assets/slide-4-architecture-jetbrains.png) |

---

## Verified Telemetry & QA Metrics

| Check | Measured Result |
| --- | --- |
| Full corpus streaming pipeline (`Python 3.14` stdlib `compression.zstd`, zero pip deps) | **30.98s** across **745 series · 1,682 valid games · 3,363 14m+ breaks** (re-run: `29.6s`) |
| Deterministic role inference (`16,820` player slots) | **99.8%** first-scuttle jungler · **100.0%** support lowest-CS · **97.3%** canonical consistency |
| External match cross-check (`X04-1`, all 5 hosted 2026 LCS Playoff clips) | **5/5** match public LCS records (`gol.gg`, `Liquipedia`, `escorenews`) on date, winner, duration (±3s), and all 10 champions/roles |
| Time-split LCS Split 3 Playoff backtest (`n = 30` breaks — honest reporting) | Team Top-2 **76.7%** ties global Top-2 **76.7%**; lift Top-1 **13.3%** vs **25.1%** expected (`-11.8pp`) — displayed as descriptive profiling, never oversold as a predictive oracle |
| Automated verification (`npm run verify` + `npm run test:e2e`) | **0** GRID leaks · **5/5** Python · **42/42** Vitest · **5/5** Playwright Chromium E2E across **7 viewports** (`1920×1080` down to `360×800`), `0` overflow, `0` console/network errors |
| Hosted demo §4(b) compliance (`npm run check:data`) | **0** GRID raw/derived files committed · hosted pack capped at **5** curated `<=75s` excerpts (`196 KB`, `<0.01%` of corpus) |

---

## Quick Start (Zero Paid Runtime API Keys)

```bash
# 1. Clone official GRID data OUTSIDE this repository (required only for full 1,682-game local rebuild)
git clone --filter=blob:none --sparse https://github.com/cloud9esports/stl-hackathon-2026-grid-starter.git ../stl-hackathon-2026-grid-starter
cd ../stl-hackathon-2026-grid-starter && git sparse-checkout set meta lol

# 2. Install web dependencies
cd ../TapeRoom
npm --prefix web ci

# 3. Optional: rebuild full 745-series local index (.local-data/taperoom-full.json, gitignored)
npm run pipeline        # ~30s on Python 3.14+ (or set STL_DATA_DIR in .env)

# 4. Run locally (dev auto-loads local full index if built, or falls back to §4(b) demo pack)
npm run dev             # http://127.0.0.1:5179

# 5. Full verification & 7-viewport Chromium E2E
npm run verify          # check:data + Python (5) + tsc + Vitest (42) + Vite build
npm run test:e2e        # Playwright Chromium production-preview suite (5 tests / 7 viewports)
```

---

## JetBrains PyCharm + Air + Junie Integration

Open `TapeRoom` in **PyCharm 2026.3** (or **WebStorm**) to use:
- **Three shared Run Configurations** under `.idea/runConfigurations/`: `TapeRoom: Full GRID Pipeline (1,682 Games)`, `TapeRoom: Web Dev Server`, and `TapeRoom: Verify & Data Leak Guard`.
- **License §4(c) AI Context Protection:** `.aiignore` prevents proprietary GRID `.zst`/`.jsonl`/`.csv` and `.env` files from entering AI context.
- **Multi-Model JetBrains Air + Junie Engineering Log:** Read [`docs/AI_WORKFLOW_STORY.md`](docs/AI_WORKFLOW_STORY.md) for the transparent episode-by-episode build story orchestrating **Claude Opus 5.5** (statistical pipeline & backtest honesty) and **GPT-6.3 Astra** (cartographic SVG replay, responsive broadcast UI, and Playwright E2E harness) inside JetBrains Air.

---

## Submission & Engineering Docs

- **AI-Powered Workflow Story (Bonus Prize):** [`docs/AI_WORKFLOW_STORY.md`](docs/AI_WORKFLOW_STORY.md)
- **Devpost Submission Kit:** [`docs/HACKATHON_SUBMISSION.md`](docs/HACKATHON_SUBMISSION.md)
- **< 3-Minute Demo Video Script:** [`docs/DEMO_VIDEO_SCRIPT.md`](docs/DEMO_VIDEO_SCRIPT.md)
- **Decision & Experiment Records:** [`docs/learning/DECISIONS.md`](docs/learning/DECISIONS.md) · [`docs/learning/EXPERIMENTS.md`](docs/learning/EXPERIMENTS.md)

---

## Data License & Legal Notice

Official match data is provided by **GRID** through [`cloud9esports/stl-hackathon-2026-grid-starter`](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter) under a proprietary hackathon-only license. **No GRID data files or full derived datasets are committed to this repository.** Hosted builds contain aggregated team statistics plus 5 curated 75-second demonstration excerpts (`<0.01%` of corpus) strictly under Sky's The Limit 2026 Hackathon License §4(b).

*Match data provided by GRID. League of Legends is a trademark of Riot Games, Inc. This project is not endorsed by Riot Games and uses 100% original vector cartography and iconography.*
