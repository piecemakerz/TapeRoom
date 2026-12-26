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

**TapeRoom** opens with a **1-screen cinematic launch lobby** (real-data 2D preview, 3-step loop, 5 Playoff quick-launch clips, and deep-link bypass) leading directly into a calm, 3-tab coaching studio (`1 Replay · 2 Draft · 3 Season` + opt-in `?` Quick Guide):

1. **60-Second 2D Tactical Film Room (`14:00+`) + All-12-Team 2D Season Break Maps:** Streams official GRID LoL `.jsonl.zst` telemetry (10-player simultaneous `{x, y}` coordinates every ~3s, `netWorth`, `baronPowerPlays`, `forwardPercentage`, `visionScore`, 30 exact-coordinate turrets, Dragon/Baron/Elder/Tower events) to auto-cut decisive 60-second inflection clips across **5 distinct 2026 LCS Playoff teams** with a slim `PLAYOFF CLIPS` switcher, while giving coaches an aggregated 6-zone **Season 2D Break Map** (§4(b) safe summary, zero raw feeds) on the dedicated `3 · Season` tab for **all 12 2026 LCS teams** (both the 5 clip teams and 7 profile-only teams). Includes original memoized vector terrain, readable `T/J/M/B/S` role tokens, 14-second time-decaying trails with teleport/death breaks, unambiguous `Actor ⚔ Target` kill pulses, a visualized **4,200-unit `−15s` pit setup radius ring** with **human walk-time rotation vectors** (`~26s away`, `~13s away`), a **5-dot visual presence graphic** (`Liquid 3 vs 5 Cloud9`) + single benchmark bar (`34%` vs `LCS avg 29%`), a **3,600-unit `ISOLATED CATCH` ring** for side-lane overextensions, below-the-fold interactive 5v5 rosters with live pit distance vectors, and a unified media dock combining Play, segmented `±5s`/speed controls, inline `Trails · Zones · Names` toggles, and 5 chapter beats (`Setup −15s · Dragon/Baron · Catch · Break · Flip → Blue/Red · End`) on a split Blue↔Red gold reversal graph.
2. **Pure Fearless Bo3/Bo5 Draft Studio (`2 · Draft`), Leave Open & Pinch Radar:** Dedicated Drafter.lol-style Fearless workspace with **cumulative per-game `G1–G5` manual locks** (`✕ G1` / `✕ G2`) in a `Used in this series` strip, a `+ Add played champ` full-pool selector, role-balanced `Simulate prior` burns across Opponent + Cloud9 (`TOP→SUP`), threat-weighted **break-linked target bans** strictly separated from **`Leave open (low WR)`** opponent trap picks (`FlyQuest Sion 22.2%`, `Rumble 25%`), the 5-role **Fearless Pinch Radar** (`Low / Thin / OK`) on 14-champ latest 2026 starter pools (`[C9 Pool | Opponent]` toggle), shareable URL state with burned champions (`?team&clip&view&len&g&locks`), **Cloud9 self-scout** mode, and 1-click Markdown or clean `@media print` 1-page Coach Briefs with deduped diagnosis and dynamic spatial / 2D break-zone context.

---

## Visual Tour

| 1. 60-Second 2D Film Room | 2. Launch Lobby & 12-Team Season Profile |
| :---: | :---: |
| ![60-Second 2D Film Room](docs/assets/slide-1-film-room.png) | ![Launch Lobby and Season Profile](docs/assets/slide-2-flip-telemetry.png) |

| 3. Pure Fearless Bo3/Bo5 Draft & Print Brief | 4. Python 3.14 Pipeline & PyCharm Air Workflow |
| :---: | :---: |
| ![Fearless Draft War Room and Print Brief](docs/assets/slide-3-fearless-draft.png) | ![Pipeline Architecture and JetBrains Air](docs/assets/slide-4-architecture-jetbrains.png) |

---

## Verified Telemetry & QA Metrics

| Check | Measured Result |
| --- | --- |
| Full corpus streaming pipeline (`Python 3.14` stdlib `compression.zstd`, zero pip deps) | **~31.9s** across **745 series · 1,682 valid games · 3,363 14m+ breaks** |
| Deterministic role inference (`16,820` player slots) | **99.8%** first-scuttle jungler · **100.0%** support lowest-CS · **97.3%** canonical consistency |
| 2026 season roster scoping (`12` LCS teams) | Active 2026 teams isolated from 2025 `LTA` rosters; latest-match starting 5 prioritized across 14-champ pools |
| External match cross-check (`X04-1`, all 5 hosted 2026 LCS Playoff clips) | **5/5** distinct teams (`TL`, `LYON`, `FLY`, `SR`, `C9`) match public LCS records (`gol.gg`, `Liquipedia`, `escorenews`, `lolesports`) |
| Full-corpus `−15s` pit setup signal (`n = 2,180` pit breaks) | `39.9%` outnumbered · `32.8%` tied · `27.3%` up (avg `−0.37` players); among **`1,465` unequal setups, `59.3%` (`869/1,465`) break on the outnumbered side** |
| Chronological backtests (`n = 30` Playoff holdout + `n = 819` rolling 2026) | Playoff holdout (`n=30`): `+12.8pp` Lift Top-1 (`33.3%` vs `20.5%`); **Rolling 2026 (`n=819` across `191` series / `21` teams, zero same-series leakage): Lift Top-1 `25.2%` vs `25.9%` (`−0.7pp`), Top-2 `46.4%` vs `45.7%` (`+0.7pp`)** — confirming descriptive scouting framing over win prediction |
| Automated verification (`npm run verify` + `npm run test:e2e`) | **0** GRID leaks · **11/11** Python · **55/55** Vitest · **6/6** Playwright Chromium E2E across **Lobby + 7 viewports** (`1920×1080` down to `360×800`), `0` overflow, `0` console/network errors |
| Hosted demo §4(b) compliance (`npm run check:data`) | **0** GRID raw/derived files committed · hosted pack capped at **5** curated `<=95s` excerpts across **5 teams** + aggregated 12-team stats (`227 KB`, `<0.01%` of corpus) |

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
npm run pipeline        # ~30-40s on Python 3.14+ stdlib (Python 3.10–3.13 fallback: pip install zstandard)

# 4. Run locally (dev auto-loads local full index if built, or falls back to §4(b) demo pack)
npm run dev             # http://127.0.0.1:5179

# 5. Full verification & 7-viewport Chromium E2E
npm run verify          # check:data + Python (11) + tsc + Vitest (55) + Vite build
npm run test:e2e        # Playwright Chromium production-preview suite (6 tests: Lobby + 7 viewports)
```

---

## JetBrains PyCharm + Air + Junie Integration

Open `TapeRoom` in **PyCharm 2026.3** (or **WebStorm**) to use:
- **Three shared Run Configurations** under `.idea/runConfigurations/`: `TapeRoom: Full GRID Pipeline (1,682 Games)`, `TapeRoom: Web Dev Server`, and `TapeRoom: Verify & Data Leak Guard`.
- **Junie Project Guidelines & License §4(c) Protection:** [`.junie/guidelines.md`](.junie/guidelines.md) codifies TapeRoom's 2-step scope, 2026 roster invariants, and mandatory `verify` + 7-viewport E2E gates, while `.aiignore` blocks proprietary GRID `.zst`/`.jsonl`/`.csv` and `.env` files from AI context.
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
