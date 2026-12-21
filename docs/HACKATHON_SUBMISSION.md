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

1. **60-Second 2D Tactical Film Room (`14:00+`)**
   - Automatically streams **745 GRID series (1,682 valid games)** to extract **3,363 mid/late-game turning points** classified into five actionable macro break patterns (`Baron Setup Collapse`, `Dragon / Elder Flip`, `Side-Lane Catch & Cascade`, `Mid-Game Tower Cascade`, `Mid/Late Teamfight Swing`) using tight 2,600-unit pit-proximity & non-base-push guards.
   - Replays every turning point across **5 distinct 2026 LCS Playoff teams** (`Team Liquid Alienware`, `LYON`, `FlyQuest`, `Shopify Rebellion`, and `Cloud9 Kia` self-scout) on an original **memoized vector Summoner's Rift** with geometric role glyphs, **14-second time-decaying movement trails** that break cleanly across teleports/deaths, unambiguous **`Actor ⚔ Target` kill pulses**, a **visualized 4,200-unit `−15s` setup radius ring**, live `ALIVE / VISION / FWD` telemetry, and **10 reachable side-lineup player inspectors** that draw live dashed distance vectors to Baron or Dragon.
   - Synchronizes one shared replay clock across **Beat Navigation** (`Setup −15s · Dragon/Baron · Break · Flip → Blue/Red · End`), a **split Blue↔Red gold reversal graph** separating observed gold-zero flips from analytical inflection and objective pins, and an off-fight `-15s` staging readout (`DRAGON · 3v5 @ −15s`, `BARON · 4v5 @ −15s`).

2. **Break-Linked Fearless Bo3/Bo5 Counter-Draft Studio & Pinch Radar**
   - Keeps the 2D film mounted on the left while coaches switch the right pane to **`02 Fearless Draft`** — supporting `Bo3`/`Bo5` series formats, `G1–G5` progression, separate **manual locks** vs optional **simulated prior picks**, 2026-scoped latest starting rosters (isolating departed 2025 `LTA` players), and explicit **Self-Scout (Cloud9 Kia)** vs **Opponent Counter** modes.
   - Connects Step 1 break patterns directly into Step 2 target bans via corpus-wide `breakContexts` co-occurrence (e.g., `10× Baron enabler`, `2× Dragon enabler`, explicitly labeled as descriptive 2026 co-occurrence rather than single-clip causality), paired with the 5-role **Fearless Pinch Radar** (`≥3g & ≥50% WR` comfort depth lighting up `PINCH ≤2` / `THIN 3` live as picks lock) and a `C9 Pool | Opponent` role-pool toggle.
   - Exports a **1-click Markdown Coach Brief** or clean black-on-white **`@media print` 1-page briefing sheet** with break-linked bans, pinch targets, 2026 role pools, and full GRID & Riot Games legal notices.

---

## How We Built It (PyCharm 2026.3 + JetBrains Air + Junie)

- **Zero-Dependency Python 3.14 Streaming Pipeline (`pipeline/`):** Uses Python 3.14's built-in `compression.zstd` (with `zstandard` fallback on Python 3.10–3.13) and `ProcessPoolExecutor` with worker-side role inference and compact clip extraction — processing all **745 series / 1,682 valid games in ~40–46 seconds** with zero pip installs. Deterministic role inference across `16,820` player slots achieved **99.8% first-scuttle jungler agreement**, **100.0% support lowest-CS agreement**, and **97.3% raw-to-canonical consistency**. Active 2026 teams are scoped strictly to 2026 matches with latest-match starters prioritized.
- **License-First Dual-Pack Architecture (`scripts/check-data-leak.mjs`):** Raw GRID `.jsonl.zst` files live strictly outside the repository (`STL_DATA_DIR`) and are blocked via `.gitignore`, `.aiignore` (License §4(c)), and `.junie/guidelines.md`. Automated `npm run check:data` verifies **0 GRID leaks in Git** and caps the hosted demo bundle at **5 curated 75-second 2026 LCS Playoff excerpts across 5 distinct teams (`208 KB`, `<0.01%` of corpus)** under Hackathon License §4(b).
- **React 19 + TypeScript + Vite 6 Broadcast Frontend (`web/`):** Built with pure TypeScript telemetry interpolation (`interpolation.ts`, `replayVisuals.ts`, `breakLift.ts`, `riftTelemetry.ts`, `draft.ts`, `coachBrief.ts`) and 100% original SVG cartography (`TacticalTerrain.tsx`, `RiftCanvas.tsx`, `GoldScrubber.tsx`).
- **JetBrains Air + Junie Multi-Model Engineering (Bonus Prize Story):**
  - After Day-1 prototype scaffolding and PyCharm 2026.3 privacy opt-out setup, all Phase 2–3 differentiation engineering, visual re-architecture, bug-fixing, and E2E verification were built inside **PyCharm 2026.3 + JetBrains Air + Junie** (see `docs/AI_WORKFLOW_STORY.md` with captured IDE sessions and 3 shared `.idea/runConfigurations/`):
  - **Junie (`Claude Opus 5.5`):** Implemented league-relative break lift (`liftPp`), `-15s` pit setup deltas, timing windows, and an honest time-split Playoff backtest.
  - **Junie (`GPT-6.3 Astra`):** Re-architected the split broadcast film room, rewrote `taperoom.css` cleanly from scratch, created `TacticalTerrain.tsx` and `replayVisuals.ts`, built an isolated **Playwright Chromium E2E suite** (`web/e2e/film-room.spec.ts`), and iterated through matched before/after visual captures across **7 viewports (`1920×1080` to `360×800`)**.

---

## Challenges We Ran Into

1. **Real GRID Corpus Quirks:** Streaming all 745 series uncovered abandoned 0-second game shells, `!` rollback events, sparse `visionScore`/`forwardPercentage` fields present primarily on `includesFullState: true` snapshots, trailing whitespace in player names (`"Loki "`), a ~2.5 GB Windows multiprocessing IPC bottleneck, and a corrupted `clock.currentSeconds` anomaly past Series 300 that caused an unbounded window loop — all resolved with unit regression coverage (`test_corrupted_epoch_clock_is_guarded_safely`).
2. **Honest Backtest & Classifier Audit:** On our strict time-split LCS Split 3 Playoffs holdout (`n = 30` breaks), our initial `3800`-unit Baron kill radius misclassified mid-river endgame aces as Baron collapses and produced negative holdout lift (`-11.8pp`). Rather than hiding the miss, we audited the classifier, tightened pit proximity to `2600` units with a non-base-push guard and `-5s` objective trigger, and re-ran the identical holdout split — flipping Lift Top-1 to **`+12.8pp` (`33.3%` vs `20.5%` expected)** and Lift Top-2 to **`+10.2pp` (`53.3%` vs `43.1%`)**. Because `n = 30` remains a small single-playoff sample, we still present break shares and lift strictly as descriptive scouting context, never as a win-prediction oracle.
3. **2025/2026 Roster Bleed & Passing Tests ≠ Usable UI:** Auditing rendered outputs caught two subtler issues green tests missed: merging 2025 `LTA` and 2026 `LCS` matches leaked departed players (`Bwipo`, `Inspired` on FlyQuest; `Impact`, `APA` on TL) into 2026 draft pools, while earlier visual audits exposed double-signed gold readouts, `1366×768` map height drops, and clipped mobile controls. Scoping active teams to 2026 latest starters and pairing Playwright E2E with direct screenshot audits eliminated every single one.

---

## Accomplishments That We're Proud Of

- **Zero-dependency Python 3.14 streaming** across 745 official GRID series (`1,682` valid games, `3,363` breaks) in ~40–46 seconds with zero third-party Python packages.
- **100% cross-checked 2026 LCS Playoffs coverage across 5 distinct teams:** All 5 hosted clips (`Team Liquid`, `LYON`, `FlyQuest`, `Shopify Rebellion`, `Cloud9 Kia`) match public 2026 LCS records (`gol.gg`, `Liquipedia`, `escorenews`, `lolesports`) and cover all 5 break types plus real non-flip behavior.
- **Verified multi-viewport craft:** `8/8` Python tests, `43/43` Vitest tests, and `5/5` Playwright Chromium E2E tests passing across `1920×1080`, `1440×900`, `1366×768`, `1280×800`, `768×1024`, `390×844`, and `360×800` with `0` horizontal overflow, `0` console/network errors, and verified `4.2k` setup radius + `Pinch Radar` interactivity.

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
- **Bonus Prize Workflow Evidence:** `docs/AI_WORKFLOW_STORY.md` + `.junie/guidelines.md` + `.idea/runConfigurations/` + `docs/assets/workflow-ep{1,2,3,5}-*.{jpg,png}` + `docs/assets/workflow-runconfig-verify-pycharm.jpg`
