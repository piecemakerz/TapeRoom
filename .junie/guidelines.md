# TapeRoom — Junie Project Guidelines

> Authoritative engineering rules for **JetBrains Junie** and **JetBrains Air** in `TapeRoom`
> (**Cloud9 × JetBrains: Sky's The Limit Hackathon 2026** — Category 2 + Best AI-Powered Workflow Story).

## 1. Product Scope (Strict 2-Step Coaching Loop)

1. **Step 1 (Primary · 75% focus) — 14m+ 60-Second 2D Tactical Film Room:**
   - Stream official GRID LoL `.jsonl.zst` series (`14:00+` 10-player `{x, y}` trajectories, `netWorth`, `baronPowerPlays`, `forwardPercentage`, `visionScore`, 30 exact turrets, objective events).
   - Auto-extract decisive 60-second macro turning points with `-15s` objective setup pre-roll, original memoized vector cartography (`TacticalTerrain.tsx`), unambiguous kill labels (`Actor ⚔ Target`), `4.2k` setup radius visualization, and synchronized Beat Navigation.
2. **Step 2 (Closing · 25% focus) — Linked Fearless Bo3/Bo5 Counter-Draft Studio:**
   - Mount the 2D film beside `02 Fearless Draft` (`Bo3`/`Bo5`, `G1–G5`, separate manual vs simulated locks, Self-Scout vs Opponent modes).
   - Connect Step 1 break patterns to Step 2 target bans via corpus-wide `breakContexts` co-occurrence and expose the 5-role `Fearless Pinch Radar` (`>= 3g & >= 50% WR` remaining comfort depth) plus 1-click Markdown and `@media print` Coach Briefs.
- **UI & documentation language:** English only.

## 2. Absolute GRID Data License & IP Guardrails (§3(a), §4(b), §4(c))

- **NEVER commit raw GRID files or full derived indexes** (`stl-hackathon-2026-grid-starter/`, `*.zst`, `*.jsonl`, `*.parquet`, `*.sqlite`, `*.duckdb`, `meta/`, `series.csv`, `/data/`, `.local-data/`).
- Respect `.aiignore`: never read raw GRID data payloads into AI context; read data exclusively through `pipeline/` from external `STL_DATA_DIR`.
- **Hosted §4(b) excerpt boundary:** `web/public/demo-pack.json` must remain capped at `<= 5` curated excerpts (`<= 95s` each, `< 0.01%` of corpus) with the required notice:
  `Match data provided by GRID. Not endorsed by Riot Games.`
- **100% original visuals:** Never import Riot splash art, champion portraits, or unlicensed game icons.

## 3. Data & Statistical Honesty Invariants

- Always filter `session_valid == true`, handle multi-session `grid-started-feed` resets, drop `!`-prefixed rollbacks, guard corrupted clocks (`0 <= clk <= 7200`), and join teams/players strictly on string IDs (`teamId`, `playerId`).
- Scope active 2026 team profiles (`>= 3` games in 2026) to 2026 matches and prioritize each team's latest-match starting five in `rosterPools` so departed 2025 players never leak into current draft boards.
- Keep `BARON_SETUP_COLLAPSE` and `DRAGON_SOUL_THROW` grounded in real objective events or tight pit-proximity fights (`<= 2600` units, non-base-push).
- Present break shares, lift, and `breakContexts` strictly as **descriptive historical scouting evidence** — never overclaim single-clip causality or win-rate oracle guarantees.

## 4. Mandatory Verification Gate Before Completing Any Change

Always run the full verification suite and confirm zero regressions:

```bash
PYTHONDONTWRITEBYTECODE=1 npm run verify
npm run test:e2e
```

Required passing gates:
- `npm run check:data`: `0` GRID data leaks in Git; `demo-pack.json` within §4(b) caps.
- `npm run test:py`: Python pipeline unit tests passing (purely synthetic fixtures, zero GRID files).
- `npm run typecheck` & `npm run test:web`: TypeScript `0` errors; Vitest suite passing.
- `npm run build` & `npm run test:e2e`: Production Vite build + Playwright Chromium E2E across all 7 viewports (`1920×1080` down to `360×800`), `0` horizontal overflow, `0` console/network errors, `fieldSize >= 350px`.
- Visually inspect rendered captures in `.runtime/playwright/screenshots/` whenever changing layout or SVG graphics.
