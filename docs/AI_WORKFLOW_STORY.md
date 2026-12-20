# TapeRoom — AI-Powered Workflow Story

> Living engineering log for the **Best AI-Powered Workflow Story** bonus prize (\$1,000) in the **Cloud9 × JetBrains: Sky's The Limit Hackathon 2026**.
>
> **Attribution Policy:** We record which tool actually performed each stage rather than blending tools together. Phase 1 initial scaffolding ran outside JetBrains while configuring the IDE environment; Phase 2–3 core feature engineering, data-signal differentiation, debugging, and verification are executed directly in **JetBrains PyCharm 2026.3 + JetBrains Air / Junie**.

---

## 1. Environment & Compliance Setup (2026-12-20)

- **JetBrains Workspace Setup:** Opened `TapeRoom` in **PyCharm 2026.3** (All Products Pack + AI Ultimate), verified IDE usage-statistics opt-out (`Data Sharing`) and AI detailed data-collection opt-out (`AI Assistant | Project Settings`) in compliance with GRID Hackathon `LICENSE.md` §4(c).
- **License & Privacy Guardrails:** Configured `.aiignore` (blocking GRID `.zst`/`.jsonl`/`.csv` and `.env` from AI context), `.gitignore` (blocking raw GRID files and `.local-data/`), and `scripts/check-data-leak.mjs` (`npm run check:data`), plus committed three shared PyCharm Run Configurations under `.idea/runConfigurations/` (`Full GRID Pipeline`, `Web Dev Server`, `Verify & Data Leak Guard`).

---

## 2. Phase 1 — Initial Prototype & GRID Pipeline Scaffolding (2026-12-20, External AI Assistant)

During Day 1 prototyping (prior to transitioning active feature development into PyCharm + Air/Junie), an external AI coding assistant (Antigravity / Gemini) was used to scaffold the Python 3.14 streaming pipeline and React/Vite 2D tactical film room MVP. Real GRID corpus quirks discovered and guarded during Phase 1:

1. **Abandoned 0-Second Game Shells & `!` Rollbacks:** Streaming `events_3000374_grid.jsonl.zst` exposed an empty 0-second game ID inside a 4-game playoff series plus explicit `series-!started-game` rollback events — guarded in `pipeline/grid_reader.py`.
2. **Sparse `visionScore` & `forwardPercentage` Fields:** Live telemetry showed team `visionScore` and `forwardPercentage` populate primarily on `includesFullState: true` frames rather than partial deltas — handled via stateful full-snapshot merging.
3. **Trailing Whitespace in Player Names (`"Loki "`):** Normalized team, player, and champion identifiers centrally.
4. **Windows Multiprocessing IPC Bottleneck Across 745 Series:** Returning full 1,000-frame game objects across Windows worker pipes stalled serialization (~2.5 GB payload). Refactoring `_worker_process_series` in `pipeline/build.py` to infer roles and extract compact 75-second clips inside each worker cut cross-process IPC payload by >95%.
5. **Corrupted Clock Anomaly (Series 300–450):** Full-corpus runs stalled at 100% CPU when an anomalous `clock.currentSeconds` value inflated `range(840, duration_sec, 15)`. Guarding `0 <= clk <= 7200` in `pipeline/grid_reader.py`, bounding `turning_points.py` by actual frame timestamps, and switching `_find_frame_at` to `bisect_left` brought the entire **745-series / 1,682-valid-game** extraction down to **30.98s** (covered by `test_corrupted_epoch_clock_is_guarded_safely`).

---

## 3. Phase 2–3 — Differentiation Engineering & Verification Log

Tool attribution is per episode: Episode 1 (`ab0f8cc`) was executed using **Junie (`Claude Opus 5.5`)**, and Episodes 2 (`5d360a1`) and 3 were executed using **Junie (`GPT-6.3 Astra`)**, all inside **JetBrains Air** sessions in **PyCharm 2026.3**. Captured PyCharm + Air screenshots are attached below for each completed episode.

### Episode 1 — X02 League-Relative Break Signals (`pipeline/`, `web/`)

- **Problem / before:** The time-split LCS Split 3 Playoff backtest evaluated `n=30` breaks across four playoff teams. Team-frequency Top-1 matched `36.7%`; team Top-2 matched `76.7%`, exactly tied with the global Top-2 baseline (`76.7%`). Baron/Dragon-heavy league frequencies obscured team-specific differences.
- **Junie contribution:** Added corpus league shares and percentage-point lift to team break profiles, pre-objective `-15s` pit setup delta/outnumbered rates, and three timing buckets. Added a separate team lift ranking to the backtest while retaining the original frequency Top-1/Top-2 and global Top-2 metrics. The UI now shows the current break's league comparison, the team's highest-lift break, pit setup metrics, and timing distribution. Synthetic unit tests cover the calculations and bucket boundaries.
- **Method:** Rank each playoff team's pre-cutoff break-type share minus the pre-cutoff league share; ties resolve by count and then type name. The league-expected hit rate is the sum of training league shares for the predicted type(s), not the held-out outcome. This keeps the benchmark honest and prevents using playoff data to choose the prediction.
- **After (same split and `n=30`):** Team-frequency Top-1 remained `36.7%`; team-frequency Top-2 remained `76.7%` vs global Top-2 `76.7%`. Lift Top-1 matched `13.3%` vs league-expected `25.1%` (**edge `-11.8pp`**); lift Top-2 matched `36.7%` vs league-expected `42.3%` (**difference `-5.6pp`**). The added global Top-1 baseline was `46.7%`; four teams had sufficient training history. The lift-based prediction did **not** improve predictive accuracy in this holdout.
- **Pipeline and verification evidence:** `npm run pipeline` processed `745` series, `1,682` valid games, and `3,363` 14m+ clips in `29.6s`; role checks were `99.8%` first-scuttle jungler, `100.0%` support-lowest-CS, and `97.3%` raw-to-canonical role agreement. `npm run verify` passed: `check:data` found `0` GRID data leaks, Python tests `5/5`, web tests `7/7`, TypeScript typecheck, and production build.
- **Interpretation / next experiment:** League-relative signals make profiles more descriptive but have not shown a predictive edge; the Top-2 tie is unchanged and both lift hit rates were below their expected league rates. Keep the results visible, avoid claiming a win over baseline, and test the lift ranking on a new time split or a larger held-out sample before changing that conclusion.
- **Captured evidence (`ab0f8cc`):**

![Episode 1 — PyCharm 2026.3 + JetBrains Air + Junie (Claude Opus 5.5)](assets/workflow-ep1-air-junie-opus.jpg)

### Episode 2 — Broadcast Canvas Interactivity & Coach Brief (`web/`, 2026-12-20)

- **Problem / before:** At narrow widths the three-column broadcast HUD compressed team names beside their gold badges; map tokens were not inspectable, and coaches had no quick way to share the selected opponent's diagnosis and Fearless plan.
- **Junie contribution:** Implemented with **Junie (`GPT-6.3 Astra`)** in **JetBrains Air**. Reflowed the HUD only at `480px` and below; added keyboard-accessible token hover/click telemetry (role, player, champion, K/D, alive/dead, active-pit distance), a highlighted recent 15-second trail, and a focused-pit `-15s` setup badge. Added opponent-ID-matched Markdown coach briefs with league-relative lift, setup counts and the active G1–G5 state, plus copy/manual fallback and print-only layout shared by diagnosis and planner views.
- **Verification:** `npm run verify` passed with `PYTHONDONTWRITEBYTECODE=1`: data-leak guard reported `0` GRID leaks, Python tests passed `5/5`, web Vitest passed `12/12`, TypeScript checks passed, and the production build completed. Focused Vitest coverage includes pit distance, nearest/focused pit resolution, 15-second trail filtering, missing/zero setup counts, team-matched evidence, and Markdown brief contents.
- **Follow-up browser visual QA (2026-12-20, `1440×900` & `390×844`):** Verified `0` console errors and `0` failed requests on `http://127.0.0.1:5179/`. At `390×844`, `.broadcast-hud` displays full team names (`Cloud9 Kia` / `Disguised`) with `0` horizontal overflow. A quick follow-up SVG/CSS polish resolved the two minor visual items caught during QA (deduplicated simultaneous `ELDER_DRAGON` + `DRAGON` labels, moved the `2v1 @ -15s` badge cleanly to the outer bottom rim of the pit ring, and tightened desktop map/scrubber spacing); re-verification at `1440×900` (`45:58`) confirmed the entire `.scrubber-panel` fits above the fold (`bottom=889px <= 900px`) with zero overlap between `ELDER DRAGON` and `2v1 @ -15s`.
- **Captured evidence (PyCharm 2026.3 + JetBrains Air + Junie `GPT-6.3 Astra`):**

![Episode 2 — PyCharm 2026.3 + JetBrains Air + Junie (GPT-6.3 Astra)](assets/workflow-ep2-air-junie-astra.png)

### Episode 3 — Broadcast Film-Room Interaction & Linked Planner Context (`web/`, 2026-12-20)

- **Problem / before:** Gold swings used one color, objective markers were passive, and the 60-second diagnosis had no compact keyboard, live telemetry, quick-filter, or explicit handoff context into the Fearless planner.
- **Junie contribution:** Implemented with **Junie (`GPT-6.3 Astra`)** in **JetBrains Air**. Added zero-line split Blue/Red gold areas, objective-event seeks, keyboard transport and filtered-clip navigation, a live ALIVE/VISION/FWD strip and champion-to-pit distance vector, combined reel filters, and a team-matched linked-film planner banner with a return action.
- **Verification:** `npm run verify` passed: `check:data` reported `0` GRID data leaks, Python tests passed `5/5`, Vitest passed `16/16`, TypeScript reported `0` errors, and the production build completed.
- **Follow-up browser visual QA (2026-12-20, `1440×900` & `390×844`):** Verified `0` console errors and `0` failed HTTP requests on `http://127.0.0.1:5179/`. At `1440×900`, the entire `.scrubber-panel` fits cleanly above the fold (`bottom=873px <= 900px`) with Blue/Red split gold areas, clickable objective seeks, keyboard shortcut hint, live `ALIVE / VISION / FWD` strip, dashed champion-to-pit distance vector (`10.6k` pill from `Ryze · Loki` to Dragon Pit), left-reel quick filters (`120 → 99 → 56 → 120`), and the View 2 `LINKED FROM 60S FILM` bridge + `← Back to 60s Tape` return button. At `390×844`, confirmed `0` horizontal overflow, legible full team names, and clean single-line telemetry wrapping.
- **Captured evidence (PyCharm 2026.3 + JetBrains Air + Junie `GPT-6.3 Astra`, 5-minute run):**

![Episode 3 — PyCharm 2026.3 + JetBrains Air + Junie (GPT-6.3 Astra)](assets/workflow-ep3-air-junie-astra.png)

### Planned follow-ups

- **X04 LCS 2026 VOD Cross-Check & PyCharm Run Configuration Evidence:** Cross-check 3 flagship Cloud9 Kia 60-second clips against official LCS 2026 VOD timestamps and record reproducible runs of the committed `.idea/runConfigurations/` inside PyCharm 2026.3 before D-5 visual asset capture.
