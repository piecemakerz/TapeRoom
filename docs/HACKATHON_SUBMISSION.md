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
   - Automatically streams **745 GRID series (1,682 valid games)** to extract **3,363 mid/late-game turning points** classified into five actionable macro break patterns (`Baron Setup Collapse`, `Dragon / Elder Flip`, `Side-Lane Catch & Cascade`, `Mid-Game Tower Cascade`, `Mid/Late Teamfight Swing`).
   - Replays every turning point on an original **memoized vector Summoner's Rift** with geometric role glyphs, **14-second time-decaying movement trails** that cleanly break across teleports/deaths/missing frames, live `ALIVE / VISION / FWD` telemetry, and **10 reachable side-lineup player inspectors** that draw live dashed distance vectors to the active objective pit (e.g., `Annie · APA · 3.8k to BARON`).
   - Synchronizes one shared replay clock across **Beat Navigation** (`Setup −15s · Break · Flip → Blue/Red · End`), a **split Blue↔Red gold reversal graph** separating observed gold-zero flips from analytical inflection and objective pins, and an off-fight `-15s` staging comparison readout (`DRAGON · 3v5 @ −15s`).

2. **Linked Fearless Bo3/Bo5 Counter-Draft Studio & Coach Brief**
   - Keeps the 2D film mounted on the left while coaches switch the right pane to **`02 Fearless Draft`** — supporting `Bo3`/`Bo5` series formats, `G1–G5` progression, separate **manual locks** vs optional **simulated prior picks**, and explicit **Self-Scout (Cloud9 Kia)** vs **Opponent Counter** modes.
   - Displays transparent historical ban priority (explicitly labeled as descriptive historical picks/bans/win-rate context, never falsely presented as causal proof) alongside Cloud9 Kia's remaining proven role pools.
   - Exports a **1-click Markdown Coach Brief** or clean black-on-white **`@media print` 1-page briefing sheet** with full GRID & Riot Games legal notices.

---

## How We Built It (PyCharm 2026.3 + JetBrains Air + Junie)

- **Zero-Dependency Python 3.14 Streaming Pipeline (`pipeline/`):** Uses Python 3.14's built-in `compression.zstd` and `ProcessPoolExecutor` with worker-side role inference and compact clip extraction — processing all **745 series / 1,682 valid games in ~31 seconds** with zero pip installs. Deterministic role inference across `16,820` player slots achieved **99.8% first-scuttle jungler agreement**, **100.0% support lowest-CS agreement**, and **97.3% raw-to-canonical consistency**.
- **License-First Dual-Pack Architecture (`scripts/check-data-leak.mjs`):** Raw GRID `.jsonl.zst` files live strictly outside the repository (`STL_DATA_DIR`) and are blocked via `.gitignore` and `.aiignore` (License §4(c)). Automated `npm run check:data` verifies **0 GRID leaks in Git** and caps the hosted demo bundle at **5 curated 75-second 2026 LCS Playoff excerpts (`196 KB`, `<0.01%` of corpus)** under Hackathon License §4(b).
- **React 19 + TypeScript + Vite 6 Broadcast Frontend (`web/`):** Built with pure TypeScript telemetry interpolation (`interpolation.ts`, `replayVisuals.ts`, `breakLift.ts`, `riftTelemetry.ts`, `draft.ts`, `coachBrief.ts`) and 100% original SVG cartography (`TacticalTerrain.tsx`, `RiftCanvas.tsx`, `GoldScrubber.tsx`).
- **JetBrains Air + Junie Multi-Model Engineering (Bonus Prize Story):**
  - After Day-1 prototype scaffolding and PyCharm 2026.3 privacy opt-out setup, all Phase 2–3 differentiation engineering, visual re-architecture, bug-fixing, and E2E verification were built inside **PyCharm 2026.3 + JetBrains Air + Junie** (see `docs/AI_WORKFLOW_STORY.md` with captured IDE sessions and 3 shared `.idea/runConfigurations/`):
  - **Junie (`Claude Opus 5.5`):** Implemented league-relative break lift (`liftPp`), `-15s` pit setup deltas, timing windows, and an honest time-split Playoff backtest.
  - **Junie (`GPT-6.3 Astra`):** Re-architected the split broadcast film room, rewrote `taperoom.css` cleanly from scratch, created `TacticalTerrain.tsx` and `replayVisuals.ts`, built an isolated **Playwright Chromium E2E suite** (`web/e2e/film-room.spec.ts`), and iterated through matched before/after visual captures across **7 viewports (`1920×1080` to `360×800`)**.

---

## Challenges We Ran Into

1. **Real GRID Corpus Quirks:** Streaming all 745 series uncovered abandoned 0-second game shells, `!` rollback events, sparse `visionScore`/`forwardPercentage` fields present primarily on `includesFullState: true` snapshots, trailing whitespace in player names (`"Loki "`), a ~2.5 GB Windows multiprocessing IPC bottleneck, and a corrupted `clock.currentSeconds` anomaly past Series 300 that caused an unbounded window loop — all resolved with unit regression coverage (`test_corrupted_epoch_clock_is_guarded_safely`).
2. **Honest Backtest Reality Check:** On our strict time-split LCS Split 3 Playoffs holdout (`n = 30` breaks), raw team Top-2 break frequency (`76.7%`) tied the global Top-2 baseline (`76.7%`), and league-relative lift Top-1 (`13.3%`) underperformed league expectation (`25.1%`, `-11.8pp`). Rather than cherry-picking or fabricating a predictive claim, we kept the exact numbers visible and reframed our UI copy honestly as descriptive scouting evidence and testable coaching hypotheses.
3. **Passing Tests ≠ Usable Broadcast UI:** Even after unit tests and initial Playwright runs turned green, direct screenshot review exposed double-signed gold readouts (`RED −+2.9kG`), a squished `181px` map on `1366×768` laptops, off-screen mobile playback controls, and a clipped mobile `End` button. Visual before/after probe cycles caught and eliminated every single one.

---

## Accomplishments That We're Proud Of

- **31-second full-corpus Python 3.14 streaming** across 745 official GRID series with zero third-party Python packages.
- **100% cross-checked 2026 LCS Playoffs accuracy:** All 5 hosted clips match public 2026 LCS records (`gol.gg`, `Liquipedia`, `escorenews`) on date, winner, game duration (±3s), and all 10 players/champions.
- **Verified multi-viewport craft:** `5/5` Python tests, `42/42` Vitest tests, and `5/5` Playwright Chromium E2E tests passing across `1920×1080`, `1440×900`, `1366×768`, `1280×800`, `768×1024`, `390×844`, and `360×800` with `0` horizontal overflow, `0` console/network errors, and `0` playback layout shift.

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
- **YouTube 16:9 Thumbnail (`1280×720`):** `docs/assets/youtube-thumb-16x9.png`
- **Gallery Slides (`1600×1000`):**
  1. `docs/assets/slide-1-film-room.png`
  2. `docs/assets/slide-2-flip-telemetry.png`
  3. `docs/assets/slide-3-fearless-draft.png`
  4. `docs/assets/slide-4-architecture-jetbrains.png`
- **README Animated Hero (`7.9s`):** `docs/assets/taperoom-demo-8s.gif`
- **Bonus Prize Workflow Evidence:** `docs/AI_WORKFLOW_STORY.md` + `docs/assets/workflow-ep{1,2,3,5}-*.{jpg,png}` + `docs/assets/workflow-runconfig-verify-pycharm.jpg`
