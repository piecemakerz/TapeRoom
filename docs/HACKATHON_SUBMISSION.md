# TapeRoom — Devpost Submission Kit

> Copy-ready submission text for **Cloud9 × JetBrains: Sky's The Limit Hackathon 2026**
> - **Primary Track:** Category 2 — League of Legends: Macro Scouting & Draft Management System
> - **Bonus Prize:** Best AI-Powered Workflow Story ($1,000)

---

## Project Name & Tagline

- **Project Name:** `TapeRoom`
- **Live Demo URL (Zero-Install):** `https://piecemakerz.github.io/TapeRoom/`
- **Public GitHub Repo:** `https://github.com/piecemakerz/TapeRoom`
- **Elevator Pitch (<= 200 chars, front-loaded for Devpost 2-line gallery card):**
  `Turn 40h of LoL VODs into 60s 2D turning-point replays & Fearless Draft bans — built on 745 official GRID pro series with PyCharm + JetBrains Air.`

---

## Inspiration

Preparing a League of Legends coaching staff for a Fearless Bo3 or Bo5 series still splits awkwardly across two worlds: static spreadsheets/pick-rate boards on one screen and 40+ hours of manual VOD scrubbing on the other.

When we inspected the official 2026 GRID LoL telemetry streams, we found a rich signal most scouting dashboards leave untapped: **all 10 players' simultaneous `{x, y}` coordinates every ~3 seconds well past 14:00**, paired with exact-coordinate turrets, `netWorth` curves, `baronPowerPlays`, `forwardPercentage`, `visionScore`, and objective timestamps. Instead of building another pre-14-minute heatmap or static pick-rate table, we built **TapeRoom** — a broadcast-grade 2D tactical film room that auto-cuts the decisive 60-second mid/late-game collapses and mounts them directly beside a Fearless Bo3/Bo5 draft board.

---

## What It Does

TapeRoom turns raw GRID LoL series files into a tight, zero-input 2-step coaching workflow:

1. **60-Second 2D Tactical Film Room (`14:00+`) & All-12-Team Season 2D Maps**
   - Automatically streams **745 GRID series (1,682 valid games)** in **31.9s** with zero pip dependencies to extract **3,363 mid/late-game turning points** classified into five actionable macro break patterns (`Baron Setup Collapse`, `Dragon / Elder Flip`, `Side-Lane Catch & Cascade`, `Mid-Game Tower Cascade`, `Mid/Late Teamfight Swing`) using tight 2,600-unit pit-proximity & non-base-push guards.
   - Replays every turning point across **5 distinct 2026 LCS Playoff teams** (`Team Liquid Alienware`, `LYON`, `FlyQuest`, `Shopify Rebellion`, and `Cloud9 Kia` self-scout) with 1-click quick-cut pills (`▶ C9 Fight · ▶ LYON Baron · ▶ FLY Tower · ▶ SR Catch`) on an original **memoized vector Summoner's Rift** with geometric role glyphs, **14-second time-decaying movement trails**, unambiguous **`Actor ⚔ Target` kill pulses**, a **4,200-unit `−15s` pit setup zone ring** with **auto-diagnosed missing/dead players** (`Missing @ −15s: MID Lissandra (10.3k) · JGL Pantheon (5.0k)` / `JGL Wukong (DEAD · no Smite)`) and dashed amber late-rotation vectors, a **3,600-unit `ISOLATED CATCH` overlay** (`nearestAllyDist` telemetry on side-lane catches), dynamic non-pit evidence tiles, live `ALIVE / VISION / FWD` telemetry, and **10 reachable side-lineup player inspectors** drawing dashed distance vectors to Baron or Dragon.
   - Provides a **Season 2D Break Map** on the same schematic Rift for **all 12 2026 LCS teams** — via a 1-click `Season 2D Map ↔ 60s Replay` toggle on the 5 Playoff clip teams and directly on the 7 profile-only teams (`Disguised`, `Sentinels`, `Dignitas`, etc.) — using strictly aggregated 6-zone counts/shares (non-reconstructible under GRID License §4(b), with explicit `LOW n` badges when `n < 15`).
   - Synchronizes one shared replay clock across **Beat Navigation** (`Setup −15s · Dragon/Baron · Catch · Break · Flip → Blue/Red · End`) and a **split Blue↔Red gold reversal graph** separating observed gold-zero flips from analytical inflection and objective pins.

2. **Per-Game Fearless Bo3/Bo5 Studio, Leave Open · Exploit & Pinch Radar**
   - Keeps the 2D film mounted on the left while coaches manage **`02 Fearless Draft`** — supporting `Bo3`/`Bo5` formats, **cumulative per-game `G1–G5` locks** (`✕ G1` / `✕ G2`), a **`+ Lock champ`** full-pool selector, role-balanced **`Simulate prior`** burns across Opponent + Cloud9 (`TOP→SUP`), **14-champ 2026-scoped latest starting rosters**, **Blue vs Red Side WR** & **15m Deficit Comeback** splits, shareable URL query state with burned champions (`?team&clip&view&len&g&locks`), and explicit **Self-Scout (Cloud9 Kia)** vs **Opponent Counter** modes.
   - Connects Step 1 break patterns into threat-weighted Step 2 target bans (`wins`, `bansAgainst`, `WR`, and `breakCaused` enablers such as `Ryze 2× Dragon enabler`, `Rumble 10× Baron enabler`) while strictly separating opponent low-WR / high-suffered trap picks into **`Leave Open · Exploit`** chips (e.g., FlyQuest `Sion 22.2% WR · 3× Tower breaks`, `Rumble 25% WR · 2× Tower breaks`), paired with the 5-role **Fearless Pinch Radar** (unclipped above the `1440×900` fold with transparent adaptive thresholds for low-WR / small-sample teams) and a `C9 Pool | Opponent` role-pool toggle.
   - Exports a **1-click Markdown Coach Brief** (including a live shareable link) or clean black-on-white **`@media print` 1-page briefing sheet** with deduped diagnosis, `Missing @ −15s` / dynamic spatial or 2D season break-footprint context, per-game locks, side splits, exploit picks, pinch targets, 2026 role pools, and full GRID & Riot Games legal notices.

---

## How We Built It (PyCharm 2026.3 + JetBrains Air + Junie)

- **Zero-Dependency Python 3.14 Streaming Pipeline (`pipeline/`):** Uses Python 3.14's built-in `compression.zstd` (with `zstandard` fallback on Python 3.10–3.13) and `ProcessPoolExecutor` with worker-side role inference and compact clip extraction — processing all **745 series / 1,682 valid games in 31.9 seconds** with zero pip installs. Deterministic role inference across `16,820` player slots achieved **99.8% first-scuttle jungler agreement**, **100.0% support lowest-CS agreement**, and **97.3% raw-to-canonical consistency**. Active 2026 teams are scoped strictly to 2026 matches with latest-match starters prioritized across 14-champ pools.
- **License-First Dual-Pack Architecture (`scripts/check-data-leak.mjs`):** Raw GRID `.jsonl.zst` files live strictly outside the repository (`STL_DATA_DIR`) and are blocked via `.gitignore`, `.aiignore` (License §4(c)), and `.junie/guidelines.md`. Automated `npm run check:data` verifies **0 GRID leaks in Git** and caps the hosted demo bundle at **5 curated `<=95s` 2026 LCS Playoff excerpts across 5 distinct teams plus aggregated 12-team statistics (`227 KB`, `<0.01%` of corpus)** under Hackathon License §4(b).
- **React 19 + TypeScript + Vite 6 Broadcast Frontend (`web/`):** Built with pure TypeScript telemetry interpolation (`interpolation.ts`, `replayVisuals.ts`, `breakLift.ts`, `riftTelemetry.ts`, `draft.ts`, `coachBrief.ts`) and 100% original SVG cartography (`TacticalTerrain.tsx`, `RiftCanvas.tsx`, `GoldScrubber.tsx`).
- **JetBrains Air + Junie Multi-Model Engineering (Bonus Prize Story):**
  - After Day-1 prototype scaffolding and PyCharm 2026.3 privacy opt-out setup, all Phase 2–3 differentiation engineering, visual re-architecture, bug-fixing, and E2E verification were built inside **PyCharm 2026.3 + JetBrains Air + Junie** (see `docs/AI_WORKFLOW_STORY.md` with captured IDE sessions and 3 shared `.idea/runConfigurations/`):
  - **Junie (`Claude Opus 5.5`):** Implemented league-relative break lift (`liftPp`), `-15s` pit setup deltas, timing windows, and an honest time-split Playoff backtest.
  - **Junie (`GPT-6.3 Astra`):** Re-architected the split broadcast film room, rewrote `taperoom.css` cleanly from scratch, created `TacticalTerrain.tsx` and `replayVisuals.ts`, built an isolated **Playwright Chromium E2E suite** (`web/e2e/film-room.spec.ts`), iterated through matched before/after visual captures across **7 viewports (`1920×1080` to `360×800`)**, and—governed by `.junie/guidelines.md` in Episode 13—shipped TapeRoom's `−15s` missing/dead-player setup gap auto-diagnosis & amber late-rotation vectors (`+211 / −3` across 6 files in 4m 29s).

---

## Challenges We Ran Into

1. **Real GRID Corpus Quirks:** Streaming all 745 series uncovered abandoned 0-second game shells, `!` rollback events, sparse `visionScore`/`forwardPercentage` fields present primarily on `includesFullState: true` snapshots, trailing whitespace in player names (`"Loki "`), a ~2.5 GB Windows multiprocessing IPC bottleneck, and a corrupted `clock.currentSeconds` anomaly past Series 300 that caused an unbounded window loop — all resolved with unit regression coverage (`test_corrupted_epoch_clock_is_guarded_safely`).
2. **Honest Large-Sample Backtesting & `-15s` Empirical Validation:** After fixing our initial `3800`-unit Baron radius noise (which flipped the `n = 30` LCS Split 3 Playoff holdout lift from `-11.8pp` to `+12.8pp`), we refused to stop at a small single-playoff sample. We built two full-corpus evaluations: (a) across **`2,180` parsed pit breaks**, `39.9%` were outnumbered, `32.8%` tied, and `27.3%` up (`-0.37` avg delta) — meaning among **`1,465` unequal `-15s` setups, `59.3%` (`869/1,465`) broke on the outnumbered side**, empirically grounding our `4.2k` `-15s` setup ring; and (b) a strict series-level **rolling 2026 backtest (`n = 819` breaks across `191` series / `21` teams)** returned Lift Top-1 `25.2%` vs `25.9%` expected (`-0.7pp`) and Lift Top-2 `46.4%` vs `45.7%` (`+0.7pp`) — proving honestly that team break profiles are descriptive film-study diagnostics, never a predictive win oracle.
3. **Domain-Credibility Audits Beyond Green Tests:** Auditing rendered outputs caught subtle domain flaws green unit tests missed: merging 2025 `LTA` and 2026 `LCS` matches leaked departed players into 2026 pools; giving `+0.8` weight to `breakSuffered` recommended banning opponent low-WR traps (`FlyQuest Sion 22.2% WR`, `Rumble 25% WR`); truncating pools to `[:8]` saturated top teams while turning low-WR teams all-red at G1; and `4.2k SETUP ZONE` overlapped champion labels in crowded Baron setups. Fixing every single one and pairing Playwright E2E with direct screenshot audits transformed TapeRoom into a tool real analysts can trust.

---

## Accomplishments That We're Proud Of

- **Zero-dependency Python 3.14 streaming** across 745 official GRID series (`1,682` valid games, `3,363` breaks) in **31.9 seconds** with zero third-party Python packages.
- **Full 12-team 2D Rift coverage under strict §4(b) compliance:** 5 cross-checked 2026 LCS Playoff live 2D cuts (`TL`, `LYON`, `FLY`, `SR`, `C9` matching `gol.gg`, `Liquipedia`, `escorenews`, `lolesports`) plus aggregated 6-zone 2D Season Break Maps for all 7 profile-only LCS teams.
- **Large-sample empirical rigor & multi-viewport craft:** Verified `59.3%` unequal `-15s` pit-setup break asymmetry (`n = 1,465`), honest `n = 819` rolling 2026 validation, **`11/11` Python tests**, **`55/55` Vitest tests**, and **`6/6` Playwright Chromium E2E tests** passing across the 1-screen Launch Lobby, opt-in Quick Guide, and all 7 viewports (`1920×1080` down to `360×800`) with `0` horizontal overflow and `0` console/network errors.

---

## What We Learned

- **Visual inspection catches what green unit tests miss:** Automated assertions alone did not catch subtle double-sign readouts, laptop map starvation, or print notice duplication — pairing Playwright E2E with matched before/after screenshot audits dramatically improved product craft.
- **Honest data framing earns coaching trust:** Separating observed telemetry (`-15s` setup counts, exact gold flips) from historical descriptive rankings (ban priority) avoids overclaiming causality and makes the brief genuinely usable by real analysts.

---

## What's Next

- Add multi-clip comparison overlays (overlaying 3–5 of an opponent's Baron setups on the same 2D Rift to expose repeating ward/flank lanes).
- Support custom scrim `.jsonl.zst` drop-in analysis locally for private team prep while preserving strict offline privacy.
- Run structured usability sessions with LoL analysts/coaches when external participants are available (independent human feedback `X03` remains uncollected for this solo entry).

---

## Built With

`python` `typescript` `react` `vite` `svg` `playwright` `vitest` `pycharm` `jetbrains-air` `junie` `grid-esports-data`

---

## Submission Visual Asset Checklist

- **Devpost 3:2 Cover (`1500×1000`):** `docs/assets/devpost-cover-3x2.png` *(verified at `300×200` Squint Test)*
- **YouTube 16:9 Thumbnail (`1920×1080`):** `docs/assets/youtube-thumb-16x9.png`
- **Gallery Slides (`1600×1000`):**
  1. `docs/assets/slide-1-film-room.png`
  2. `docs/assets/slide-2-flip-telemetry.png`
  3. `docs/assets/slide-3-fearless-draft.png`
  4. `docs/assets/slide-4-architecture-jetbrains.png`
- **README Animated Hero (`7.8s`):** `docs/assets/taperoom-demo-8s.gif`
- **Bonus Prize Workflow Evidence:** `docs/AI_WORKFLOW_STORY.md` + `.junie/guidelines.md` + `.idea/runConfigurations/` + `docs/assets/workflow-ep{1,2,3,5,13}-*.{jpg,png}` + `docs/assets/workflow-runconfig-verify-pycharm.jpg`
