# TapeRoom

**40 hours of LCS tape, cut into 60-second interactive 2D turning points — and the Fearless draft plan to break every opponent.**

Built for the **Cloud9 × JetBrains: Sky's The Limit Hackathon 2026** (**Category 2: League of Legends Macro Scouting & Draft Management** + **Best AI-Powered Workflow Story**).

> **Status:** Initial repository scaffolding & GRID data feasibility verified (2026-12-20). Implementation in progress.

## Core 2-Step Workflow

1. **60-Second Turning-Point 2D Tactical Film Room (`14:00+`):** Streams official GRID LoL `.jsonl.zst` series feeds (10-player simultaneous `{x, y}` trajectories, team `netWorth` swings, `baronPowerPlays`, `forwardPercentage`, `visionScore`, item spikes, Dragon/Baron/Elder/Tower timelines) to surface and replay the decisive 60-second mid/late-game inflection windows where opponents break.
2. **Counter-Macro Fearless Win-Condition Planner:** Connects each diagnosed opponent mid/late-game vulnerability directly to actionable Bo3/Bo5 Fearless Draft win conditions, target bans, and counter-composition priorities.

## Data License & Reproducibility

Official match data is provided by **GRID** through [`cloud9esports/stl-hackathon-2026-grid-starter`](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter) under a proprietary hackathon-only license. **No GRID data files or full derived datasets are committed to this repository.**

1. Clone the official data repository **outside** this repository:
   ```bash
   git clone --filter=blob:none --sparse https://github.com/cloud9esports/stl-hackathon-2026-grid-starter.git ../stl-hackathon-2026-grid-starter
   cd ../stl-hackathon-2026-grid-starter
   git sparse-checkout set meta lol
   ```
2. Set `STL_DATA_DIR` (see [`.env.example`](.env.example)) to point to your local clone.

---

*Match data provided by GRID. League of Legends is a trademark of Riot Games, Inc. This project is not endorsed by Riot Games and uses original vector map artwork and iconography.*
