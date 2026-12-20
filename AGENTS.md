# TapeRoom — Project & Hackathon Engineering Rules

## Goal and Context

**TapeRoom** is an interactive League of Legends mid/late-game tactical film room & Fearless Draft win-condition planner built for the **Cloud9 × JetBrains: Sky's The Limit Hackathon 2026** (**Category 2: LoL Macro Scouting & Draft Management**, plus the **Best AI-Powered Workflow Story** bonus prize).

- **Communication language:** Always speak Korean with the user.
- **Product UI & documentation language:** **English only** during the hackathon sprint (do not maintain dual EN/KO UI catalogs unless explicitly requested; focus effort on coaching depth, visual craft, and demo impact).
- **Core 2-Step Loop (strict scope boundary — avoid feature bloat):**
  1. **Step 1 (Primary · 75% focus) — 14m+ 60-Second Turning-Point 2D Tactical Replayer & Objective Setup Film Room:** Ingest official GRID LoL `.jsonl.zst` event feeds (`14:00+` 10-player simultaneous `{x, y}` trajectories, `netWorth`/`moneyDifference`, `baronPowerPlays`, `forwardPercentage`, `visionScore`, item completions, Dragon/Baron/Elder/Tower timelines), auto-extract the decisive 60-second macro inflection windows where opponents break, and replay them on an original 2D Summoner's Rift tactical board.
  2. **Step 2 (Closing · 25% focus) — Counter-Macro Fearless Win-Condition Planner:** Link each diagnosed mid/late-game macro weakness to actionable Fearless Draft win conditions, target bans, and counter-composition plans across Bo3/Bo5 series.

## Absolute Data License Guard (GRID Hackathon License)

- **NEVER commit any GRID data or full derived datasets to Git** (public or private). Prohibited files include `stl-hackathon-2026-grid-starter/`, `*.zst`, `*.jsonl`, `*.parquet`, `*.sqlite`, `*.duckdb`, `meta/*.csv`, `series.csv`, and local full-corpus caches/extracts.
- Always read official data from an external local clone referenced by `STL_DATA_DIR` (default `../stl-hackathon-2026-grid-starter`). Write all derived local indexes to gitignored `.local-data/` or `data/`.
- **Hosted Judge Demo Boundary (LICENSE §4(b)):** Public web demos may include only (a) aggregated team/macro statistics that cannot reconstruct raw feeds, and (b) a tiny set of small demonstration excerpts (e.g., 3–5 curated 60-second turning-point clips, `< 0.01%` of corpus) strictly necessary to demonstrate the project to judges, with required notice: `Match data provided by GRID. Not endorsed by Riot Games.`
- **Pre-commit check:** Before every `git commit`, inspect `git diff --cached --name-only` and run the data-leak guard (`check:data`). Never blindly run `git add -A` or `git add .`.
- **GRID data caveats to enforce in code:**
  - Filter `session_valid == true` (18 invalid LoL series exist).
  - Handle multi-session files (e.g., LoL `2885343` has 2 sessions; `sequenceNumber` resets at `grid-started-feed`).
  - Drop rolled-back games/events (`!`-prefixed actions like `series-!started-game`, `player-!purchased-item`).
  - Join teams/players strictly on string IDs (`team_id`, `player_id`), never display names.
  - Merge `includesFullState: true` snapshots with partial state deltas (`visionScore`, `forwardPercentage`, `baronPowerPlays` appear primarily on full states).
  - Infer roles (Top/Jgl/Mid/Bot/Sup) deterministically and verify role accuracy quantitatively.

## JetBrains Tooling & Bonus Prize Workflow (`Best AI-Powered Workflow Story`)

- Use eligible JetBrains tools (**WebStorm** / **PyCharm** + **JetBrains Air** + **Junie**) genuinely during development.
- Commit clean, path-free supporting config files (`.idea/runConfigurations/`, `.air/`, `.junie/`) while keeping user-local state (`.idea/workspace.xml`, etc.) gitignored.
- Record concrete engineering moments where JetBrains tools / AI agents solved real GRID data or UI problems in `docs/AI_WORKFLOW_STORY.md` for the bonus submission.

## Non-Negotiable Quality & Anti-Regression Gates (Learned from Faultline)

1. **Single Brand Lock (`TapeRoom`) & Naming Checks:**
   - Keep GitHub repo, Devpost slug, app header, favicon, CLI/package names unified as `TapeRoom` from Day 1.
   - Re-scan Devpost and GitHub for naming collisions at **D-5** and **D-2**.
2. **Broadcast HUD × Tactical War Room Visual Standard & Riot IP Safety:**
   - Dark obsidian tactical canvas + Cloud9 blue accent + **100% original vector Summoner's Rift map and geometric role/objective iconography** (zero scraped Riot splash art, official logos, or unlicensed game assets).
   - **D-5 Visual Asset Sprint:** Produce Devpost 3:2 cover (`1500×1000`), YouTube 16:9 thumbnail (`1920×1080`), 4 live gallery slides, and an 8-second README animated hero preview. Visually verify every cover at **`300×200 px` (Squint Test)**.
3. **D-2 Asset Consistency Freeze (`2027-01-11 KST`):**
   - Verify that `README.md` hero media, Devpost cover/gallery/title/slug, `< 3 min` demo video, and live demo app all reflect the **exact final commit and final `TapeRoom` UI** with zero stale screenshots.
4. **Time Allocation (50 / 25 / 25) & External Validation:**
   - Spend 50% on core differentiation (14m+ turning-point engine, 2D replay canvas, verified role/macro pipeline), 25% on visual polish/demo story/zero-friction launch, 25% on core-path reliability/reproducibility.
   - Complete **Week-1 External 2-Person 5-Minute Cold Test (L01)** before heavy UI polishing.
   - Complete **External-Validity Backtest (L02)** on real 2026 LCS Split 3 matches (not self-defined synthetic accuracy).

## Hackathon Learning Record

- Read `docs/learning/README.md` (and `../learning/LESSONS.md` when working inside `coding/competitions/`) at the start of substantive work.
- Before material product, scope, technology, schedule or submission decisions, record dated rationale summaries, actual alternatives, expected outcomes, costs, uncertainty and reconsideration criteria in `docs/learning/DECISIONS.md`.
- Distinguish user decisions, delegated AI choices and proposals; link evidence.
- Preserve prior predictions. Append dated outcomes, corrections and reversals.
- Separate observed facts, hypotheses, AI evaluations and human feedback.
- Record failed/unrun checks honestly. Never invent past reasoning or time spent.
- At handoff, link actual verification, remaining risks and the next experiment.
- Freeze the actual submission in `docs/learning/RETROSPECTIVE.md` and `../INDEX.md` before results; compare it with feedback afterward.
- Keep private evidence, credentials, and machine-specific paths out of public records. Follow existing authorization for `git push`, public releases, external submissions, and paid API calls.
