# TapeRoom — < 3-Minute Demo Video Script & Shot List (`2:30` Target)

> Designed for **Cloud9 × JetBrains: Sky's The Limit Hackathon 2026** (strictly `< 3:00`, optimized to pass the **Silent 30-Second First-Screening Test** with clear on-screen captions and live 2D motion from second 0).

---

## Recording Setup Checklist

- **Resolution:** `1920×1080` @ 60fps (or `1440×900` crisp full-window Chromium capture; hide bookmarks bar and desktop notifications; turn off NVIDIA FPS overlay with `Alt+R`).
- **Demo Target:** Deployed GitHub Pages URL (or local production preview `npm --prefix web run preview` at `127.0.0.1:5181`).
- **Audio & Captions:** Crisp English voiceover + **hard-burned or YouTube CC subtitles** so judges screening on mute understand every beat within 30 seconds.

---

## Shot-by-Shot Storyboard (`2:30` Total)

### `0:00 – 0:20` · Hook: From 40 Hours of VOD to One 60-Second 2D Turning Point
- **Visual:** Open directly on live **TapeRoom** (`Cloud9 Kia vs FlyQuest · LCS Split 2 Playoffs G2 · 31:00`). Press **Play** immediately so all 10 champions move smoothly across the 2D Rift as the gold curve flips from Crimson Red (`-3.2k`) to Cloud9 Cyan (`+3.9k`, **`-7.1kG` swing in 60s**).
- **On-screen caption:** `40 HRS OF LCS VOD → 60-SECOND 2D TURNING POINTS`
- **Voiceover:** *"Before a Fearless playoff series, coaches still spend hours scrubbing VODs to find where opponents actually break after 14 minutes — and what to ban to punish it. Meet **TapeRoom**: a 60-second 2D tactical film room wired directly into a Bo3/Bo5 Fearless counter-draft studio, powered by official 2026 GRID LoL telemetry."*

### `0:20 – 0:55` · Live 2D Film Room, Beat Navigation & Crowded-Fight Telemetry
- **Visual:**
  1. Click **`Setup −15s 30:45`** → **`Break 31:00`** → **`Flip → Blue 31:05`** → **`End 31:49`** on the Beat Bar directly above the split Blue↔Red gold reversal graph (zero scrubbing friction!).
  2. Click **`MID · Annie (APA)`** in the left side-lineup inspector: show the highlighted token rising above the crowded 5v5 fight, the **14-second decaying movement trail**, and the live **`3.8k` dashed distance vector to Baron Pit**.
  3. Switch Opponent dropdown to **`Team Liquid Alienware`** (`LCS Split 3 Playoffs G4`) and click **`Setup −15s 19:15`** to show the crisp off-fight **`DRAGON · 3v5 @ −15s`** setup readout matching the right-pane diagnosis (`Team Liquid 3 vs Cloud9 Kia 5`).
- **On-screen caption:** `10-PLAYER {X,Y} TELEMETRY · EXACT GOLD FLIPS · LIVE PIT DISTANCE VECTOR`
- **Voiceover:** *"TapeRoom streams all 10 players' simultaneous `{x, y}` coordinates, turrets, vision, and gold curves directly from GRID `.jsonl.zst` files. One click jumps from `-15s` objective staging to the exact observed gold zero-crossing — and even inside a chaotic 5v5 fight, side-lineup inspectors let you select any player to trace their 14-second path and exact distance to Baron or Dragon."*

### `0:55 – 1:35` · Seamless Film-to-Fearless Bo3/Bo5 War Room & Printable Coach Brief
- **Visual:**
  1. Switch back to **`FlyQuest`** and click **`Open Fearless Draft →`** (highlight that **the 2D tactical film stays mounted right beside the draft board**!).
  2. Click **`G2`**, lock **`Varus`** and **`Ambessa`** manually (`2 locked · 2 manual`), toggle **`Bo3` / `Bo5`** and optional prior-pick simulation, and point out the transparent historical basis label (*"Ranked by historical picks, bans against and win rate, not this clip"*).
  3. Switch dropdown to **`Cloud9 Kia`** to show **Self-Scout mode** (manual locks reset cleanly; switches to *"Likely bans against us"*).
  4. Click **`Copy Brief`** (bottom-right non-blocking toast) and briefly show **`Print Brief`** clean black-on-white 1-page layout with the GRID & Riot Games notice.
- **On-screen caption:** `WATCH THE 60s BREAK → BUILD THE FEARLESS BO3/BO5 COUNTER → 1-CLICK PRINT BRIEF`
- **Voiceover:** *"Without leaving the replay, coaches open the linked Fearless Draft War Room right beside the 2D map. Toggle Bo3 or Bo5, keep manual series locks separate from simulated picks, switch cleanly between opponent scouting and Cloud9 self-scouting, and export a 1-click Markdown or print-ready coach brief."*

### `1:35 – 2:15` · Under the Hood: 31s Python 3.14 Pipeline + PyCharm / Air / Junie Story
- **Visual:**
  1. Switch to **PyCharm 2026.3** showing `.idea/runConfigurations/` (`Full GRID Pipeline`, `Verify & Data Leak Guard`) and terminal output: `745 series · 1,682 valid games · 3,363 breaks in 30.98s` · `99.8% first-scuttle jungler · 100.0% support-CS` · `0 GRID leaks` · `5 Python · 42 Vitest · 4 Playwright Chromium E2E across 7 viewports`.
  2. Show **JetBrains Air + Junie** multi-model session history (`Claude Opus 5.5` for league-lift & honest time-split Playoff backtest; `GPT-6.3 Astra` for cartographic SVG replay, before/after visual QA across `1920×1080` to `360×800`, and fixing double-signed readouts & mobile controls).
- **On-screen caption:** `745 SERIES IN 31s (ZERO PIP DEPS) · 0 GRID LEAKS · PYCHARM + AIR + JUNIE`
- **Voiceover:** *"Under the hood, a zero-dependency Python 3.14 streaming pipeline processes all 745 GRID series — 1,682 valid games — in 31 seconds while automated license guards enforce zero raw data leaks in Git. Using PyCharm 2026.3, JetBrains Air, and Junie, we orchestrated Claude Opus 5.5 for honest time-split backtesting and GPT-6.3 Astra for our cartographic SVG renderer and 7-viewport Playwright E2E suite."*

### `2:15 – 2:30` · Closing CTA
- **Visual:** Return to the crisp `TapeRoom` cover frame (`devpost-cover-3x2.png` / live app) with GitHub URL, live GitHub Pages demo URL, and MIT + GRID/Riot attribution line.
- **On-screen caption:** `TAPEROOM · TRY THE ZERO-INSTALL DEMO · CLOUD9 × JETBRAINS 2026`
- **Voiceover:** *"TapeRoom turns 40 hours of pro LoL telemetry into 60 seconds of clear tactical decisions — ready to test with zero installs in your browser. Thanks for watching!"*

---

## Pre-Upload Silent 30-Second Check (X04-3)

- [ ] Watch `0:00–0:30` with **audio completely muted**: can a judge immediately see (1) 10 moving champions on a 2D LoL map, (2) a real Blue↔Red gold reversal, and (3) the connection to Fearless Draft?
- [ ] Confirm video length is strictly **`<= 2:55`** and visibility is **Public** or **Unlisted** (accessible without login).
- [ ] Set custom thumbnail to `docs/assets/youtube-thumb-16x9.png`.
