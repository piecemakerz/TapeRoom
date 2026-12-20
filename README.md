# TapeRoom

**40 hours of LCS tape, cut into 60-second interactive 2D turning points — and the Fearless draft plan to break every opponent.**

Built for the **Cloud9 × JetBrains: Sky's The Limit Hackathon 2026** (**Category 2: League of Legends Macro Scouting & Draft Management** + **Best AI-Powered Workflow Story**).

> **Status:** Phase 1 complete — Python 3.14 full-corpus pipeline (**745 series · 1,682 valid games · 3,363 mid/late breaks in 31s**) and interactive Broadcast 2D Tactical Film Room + Fearless Counter Planner verified locally.

## Core 2-Step Workflow

1. **60-Second Turning-Point 2D Tactical Film Room (`14:00+`):** Streams official GRID LoL `.jsonl.zst` series feeds (10-player simultaneous `{x, y}` trajectories every ~3s, team `netWorth` swings, `baronPowerPlays`, `forwardPercentage`, `visionScore`, 30 exact-coordinate turrets, Dragon/Baron/Elder/Tower timelines) to auto-cut and smoothly replay the decisive 60-second mid/late-game inflection windows where opponents break.
2. **Counter-Macro Fearless Win-Condition Planner:** Connects each diagnosed opponent mid/late-game vulnerability directly to dynamic Bo3/Bo5 Fearless Draft lockouts, priority target bans, and Cloud9 Kia proven counter-macro picks.

## Verified Telemetry Metrics (745 Series · 1,682 Valid Games)

| Check | Measured Result |
| --- | --- |
| Full corpus streaming pipeline (`Python 3.14` stdlib `compression.zstd`) | **30.98s** across 745 series / 1,682 valid games / 3,363 14m+ breaks |
| Deterministic role inference (`16,820` player slots) | **99.8%** first-scuttle jungler match · **100.0%** support lowest-CS · **97.3%** canonical consistency |
| Time-split LCS Split 3 Playoff backtest (`n = 30` breaks) | **76.7%** team Top-2 break match (ties **76.7%** global Top-2 baseline — reported honestly) |
| GRID data leak & §4(b) excerpt guard (`npm run check:data`) | **0** GRID files tracked/staged · hosted demo capped at **5** curated `<=75s` clips (`189 KB`) |

## Quick Start

```bash
# 1. Clone official GRID data OUTSIDE this repository
git clone --filter=blob:none --sparse https://github.com/cloud9esports/stl-hackathon-2026-grid-starter.git ../stl-hackathon-2026-grid-starter
cd ../stl-hackathon-2026-grid-starter && git sparse-checkout set meta lol

# 2. Install web dependencies & build full local index + §4(b) demo pack
cd ../TapeRoom
npm --prefix web ci
npm run pipeline        # ~31s on Python 3.14+ (set STL_DATA_DIR if cloned elsewhere)
npm run dev             # http://127.0.0.1:5179 (auto-loads full 1,682-game local index)

# 3. Verify data-leak guard, Python tests, TypeScript, web tests & production build
npm run verify
```

## JetBrains Tooling Integration

Open `TapeRoom` in **PyCharm** (or **WebStorm**) to access three committed shared Run Configurations (`.idea/runConfigurations/`): `Full GRID Pipeline`, `Web Dev Server`, and `Verify & Data Leak Guard`, plus `.aiignore` protecting GRID data under License §4(c). See [`docs/AI_WORKFLOW_STORY.md`](docs/AI_WORKFLOW_STORY.md).

## Data License & Reproducibility

Official match data is provided by **GRID** through [`cloud9esports/stl-hackathon-2026-grid-starter`](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter) under a proprietary hackathon-only license. **No GRID data files or full derived datasets are committed to this repository.** Hosted builds use only aggregated team metrics plus 5 small 75-second demonstration excerpts (`<0.01%` of corpus) under Hackathon License §4(b).

---

*Match data provided by GRID. League of Legends is a trademark of Riot Games, Inc. This project is not endorsed by Riot Games and uses original vector map artwork and iconography.*
