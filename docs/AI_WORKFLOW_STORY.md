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

## 3. Phase 2–3 — Hands-On Engineering in JetBrains PyCharm 2026.3 + Air / Junie (Upcoming Log)

All Phase 2–3 core differentiation features, debugging sessions, test runs, and UI refinements will be executed inside **PyCharm 2026.3**, **JetBrains Air**, and **Junie**, and appended below chronologically with real commit hashes, prompt/review lessons, and screenshots:

- **[Planned · Episode 1 — Fixing the X02 Backtest Tie in `pipeline/`]:** Use PyCharm Python Test Runner + Junie/Air to add team-specific mid/late discriminators (pre-objective `-15s` pit arrival advantage, Baron Power Play gold efficiency, 15m lead conversion, and 1–2 item spike fight win rates) so team-specific scouting beats the global Top-2 baseline (`76.7%`).
- **[Planned · Episode 2 — Broadcast Canvas Interactivity & Mobile HUD Polish in `web/`]:** Use JetBrains Air / Junie to add interactive player/turret hover telemetry overlays on `RiftCanvas.tsx`, fix `390px` mobile Broadcast HUD team-name truncation, and add a 1-click Coach Film Brief export.
- **[Planned · Episode 3 — Reproducible PyCharm Verification & Evidence]:** Execute `TapeRoom: Full GRID Pipeline`, `TapeRoom: Web Dev Server`, and `TapeRoom: Verify & Data Leak Guard` from PyCharm 2026.3 and attach captured workflow evidence + `.junie`/`.air` artifacts.
