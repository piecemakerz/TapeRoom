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

Tool attribution is per episode: Episode 1 below was executed using **Junie (`Claude Opus 5.5`)** inside a **JetBrains Air** session in **PyCharm 2026.3**. No uncaptured screenshot evidence is claimed here until attached explicitly.

### Episode 1 — X02 League-Relative Break Signals (`pipeline/`, `web/`)

- **Problem / before:** The time-split LCS Split 3 Playoff backtest evaluated `n=30` breaks across four playoff teams. Team-frequency Top-1 matched `36.7%`; team Top-2 matched `76.7%`, exactly tied with the global Top-2 baseline (`76.7%`). Baron/Dragon-heavy league frequencies obscured team-specific differences.
- **Junie contribution:** Added corpus league shares and percentage-point lift to team break profiles, pre-objective `-15s` pit setup delta/outnumbered rates, and three timing buckets. Added a separate team lift ranking to the backtest while retaining the original frequency Top-1/Top-2 and global Top-2 metrics. The UI now shows the current break's league comparison, the team's highest-lift break, pit setup metrics, and timing distribution. Synthetic unit tests cover the calculations and bucket boundaries.
- **Method:** Rank each playoff team's pre-cutoff break-type share minus the pre-cutoff league share; ties resolve by count and then type name. The league-expected hit rate is the sum of training league shares for the predicted type(s), not the held-out outcome. This keeps the benchmark honest and prevents using playoff data to choose the prediction.
- **After (same split and `n=30`):** Team-frequency Top-1 remained `36.7%`; team-frequency Top-2 remained `76.7%` vs global Top-2 `76.7%`. Lift Top-1 matched `13.3%` vs league-expected `25.1%` (**edge `-11.8pp`**); lift Top-2 matched `36.7%` vs league-expected `42.3%` (**difference `-5.6pp`**). The added global Top-1 baseline was `46.7%`; four teams had sufficient training history. The lift-based prediction did **not** improve predictive accuracy in this holdout.
- **Pipeline and verification evidence:** `npm run pipeline` processed `745` series, `1,682` valid games, and `3,363` 14m+ clips in `29.6s`; role checks were `99.8%` first-scuttle jungler, `100.0%` support-lowest-CS, and `97.3%` raw-to-canonical role agreement. `npm run verify` passed: `check:data` found `0` GRID data leaks, Python tests `5/5`, web tests `7/7`, TypeScript typecheck, and production build.
- **Interpretation / next experiment:** League-relative signals make profiles more descriptive but have not shown a predictive edge; the Top-2 tie is unchanged and both lift hit rates were below their expected league rates. Keep the results visible, avoid claiming a win over baseline, and test the lift ranking on a new time split or a larger held-out sample before changing that conclusion.

### Planned follow-ups

- **Episode 2 — Broadcast Canvas Interactivity & Mobile HUD Polish in `web/`:** Explore player/turret hover telemetry overlays on `RiftCanvas.tsx`, the `390px` mobile Broadcast HUD team-name truncation, and a 1-click Coach Film Brief export.
- **Episode 3 — Reproducible IDE Workflow Evidence:** If run later, record which of PyCharm, JetBrains Air, and Junie were actually used for pipeline, web, and data-leak verification; attach only evidence that was captured.
