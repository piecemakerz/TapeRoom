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
- **Visual:** Open directly on live **TapeRoom** (`Team Liquid Alienware vs Cloud9 Kia · LCS Split 3 Playoffs G4 · 19:15`). Start on **`Setup −15s 19:15`** showing the dashed **`4.2k SETUP ZONE`** ring and **`DRAGON · ● 3v5 @ −15s ◆`**, then press **Play** so all 10 champions converge on Dragon (`19:29`), trigger clear **`Aurora ⚔ Lissandra`** kill pulses (`19:35`), and flip the gold curve from Cloud9 Cyan (`+2.0k`) to Crimson Red (`-3.1k`, **`-5.0kG` swing in 60s**).
- **On-screen caption:** `40 HRS OF LCS VOD → 60-SECOND 2D TURNING POINTS`
- **Voiceover:** *"Before a Fearless playoff series, coaches still spend hours scrubbing VODs to find where opponents actually break after 14 minutes — and what to ban to punish it. Meet **TapeRoom**: a 60-second 2D tactical film room wired directly into a Bo3/Bo5 Fearless counter-draft studio, powered by official 2026 GRID LoL telemetry."*

### `0:20 – 0:55` · Live 2D Film Room, 4.2k Setup Zone & Crowded-Fight Telemetry
- **Visual:**
  1. Click **`Setup −15s 19:15`** → **`Dragon 19:29`** → **`Break 19:30`** → **`Flip → Red 20:09`** → **`End 20:30`** on the Beat Bar directly above the split Blue↔Red gold reversal graph (zero scrubbing friction!). Point out the `4.2k SETUP ZONE` ring visually matching `3v5 @ −15s` in the right diagnosis card.
  2. Switch Opponent dropdown to **`LYON`** (`LCS Split 3 Playoffs G1 · 29:00 Baron Setup Collapse`, `BARON · 4v5 @ −15s`, actual Baron slain by Thanatos) and click **`TOP · Gwen (Dhokla)`** in the side-lineup inspector: show the highlighted token rising above the fight, the **14-second decaying movement trail**, and the live **dashed distance vector to Baron Pit**.
  3. Switch to **`Shopify Rebellion`** to click the **`Catch 20:04`** Beat button and show the glowing **`3.6k ISOLATED CATCH · 20:04`** ring (`ISOLATED CATCH · TOP SIDE · 7.3k u to ally`), then briefly select **`Disguised`** to show that even the **7 profile-only 2026 LCS teams** render a live **Aggregated 2D Season Break Map** (`BARON 49% · 26x`) under strict GRID §4(b) compliance.
- **On-screen caption:** `4.2K SETUP ZONE · 12-TEAM 2D BREAK MAPS · LIVE PIT DISTANCE VECTOR`
- **Voiceover:** *"TapeRoom streams all 10 players' simultaneous `{x, y}` coordinates, turrets, vision, and gold curves directly from GRID `.jsonl.zst` files. Across 1,465 unequal objective setups in 1,682 pro games, teams outnumbered at minus-15 seconds broke 59.3% of the time — and TapeRoom's 4,200-unit setup ring lets coaches verify 3v5 or 4v5 headcounts directly on the Rift, while even profile-only LCS teams display an aggregated 2D season break map."*

### `0:55 – 1:35` · Per-Game Fearless Bo3/Bo5 War Room, Leave Open · Exploit & Pinch Radar
- **Visual:**
  1. Jump to **`FlyQuest`** (`LCS Split 2 Playoffs G2 · 31:00`) and click **`Open Fearless Draft →`** (highlight that **the 2D tactical film stays mounted right beside the draft board**!).
  2. Point out the clean separation between threat-weighted **enabler bans** (`Karma 71.4% · 2× Tower enabler`, `Ezreal 66.7% · 3× Tower enabler`) and **`LEAVE OPEN · EXPLOIT`** opponent trap picks (`Sion 22.2% WR · 3× Tower breaks`, `Rumble 25% WR · 2× Tower breaks`).
  3. Click **`G2`**, lock **`Ambessa`** and **`Jayce`** (`✕ G2 Ambessa`, `✕ G2 Jayce`, showing cumulative per-game tracking + the `+ Lock champ (G2)…` full-pool selector + shareable `?locks=` URL), watch the **5-role Fearless Pinch Radar** light up **`TOP 2 PINCH`** cleanly above the fold on 14-champ 2026 pools, glance at **Blue vs Red Side WR** & **15m Comeback** splits, and toggle **`Opponent`** vs **`C9 Pool`**.
  4. Switch dropdown to **`Cloud9 Kia`** to show **Self-Scout mode** (`Likely bans against us` + `Vulnerability watch`), then click **`Copy Brief`** and briefly preview **`Print Brief`** clean black-on-white 1-page layout with per-game locks, exploit picks, pinch targets, and the GRID/Riot notice.
- **On-screen caption:** `ENABLER BANS VS EXPLOIT TRAPS · PER-GAME G1–G5 PINCH RADAR · 1-CLICK PRINT BRIEF`
- **Voiceover:** *"Without leaving the replay, coaches open the linked Fearless Draft War Room right beside the 2D map. Threat-weighted bans highlight winning macro enablers while low-win-rate break traps move into Leave Open · Exploit; per-game G1-to-G5 locks light up the 5-role Pinch Radar live across 14-champ 2026 rosters; and one click exports a clean Markdown or print-ready coach brief."*

### `1:35 – 2:15` · Under the Hood: Python 3.14 Pipeline + PyCharm / Air / Junie Story
- **Visual:**
  1. Switch to **PyCharm 2026.3** showing `.idea/runConfigurations/`, `.junie/guidelines.md`, `.aiignore`, and terminal output: `745 series · 1,682 valid games · 3,363 breaks` in `31.9s` · `99.8% first-scuttle jungler · 100.0% support-CS` · `0 GRID leaks` · `11 Python · 48 Vitest · 5 Playwright Chromium E2E across 7 viewports`.
  2. Show **JetBrains Air + Junie** multi-model session history (`Claude Opus 5.5` for league-lift & honest time-split backtesting — expanded to `n=2,180` pit breaks and `n=819` rolling 2026 breaks; `GPT-6.3 Astra` for cartographic SVG replay, before/after visual QA across `1920×1080` to `360×800`, and Playwright E2E).
- **On-screen caption:** `745 SERIES IN 31.9S (0 PIP DEPS) · 0 GRID LEAKS · PYCHARM + AIR + JUNIE`
- **Voiceover:** *"Under the hood, a zero-dependency Python 3.14 streaming pipeline processes all 745 GRID series — 1,682 valid games — in 32 seconds while automated license guards and `.junie/guidelines.md` enforce zero raw data leaks in Git. Using PyCharm 2026.3, JetBrains Air, and Junie, we orchestrated Claude Opus 5.5 for honest time-split validation and GPT-6.3 Astra for our cartographic SVG renderer and 7-viewport Playwright E2E suite."*

### `2:15 – 2:30` · Closing CTA
- **Visual:** Return to the crisp `TapeRoom` cover frame (`devpost-cover-3x2.png` / live app) with GitHub URL, live GitHub Pages demo URL, and MIT + GRID/Riot attribution line.
- **On-screen caption:** `TAPEROOM · TRY THE ZERO-INSTALL DEMO · CLOUD9 × JETBRAINS 2026`
- **Voiceover:** *"TapeRoom turns 40 hours of pro LoL telemetry into 60 seconds of clear tactical decisions — ready to test with zero installs in your browser. Thanks for watching!"*

---

## Pre-Upload Silent 30-Second Check (X04-3)

- [ ] Watch `0:00–0:30` with **audio completely muted**: can a judge immediately see (1) 10 moving champions on a 2D LoL map, (2) a real Blue↔Red gold reversal, and (3) the connection to Fearless Draft?
- [ ] Confirm video length is strictly **`<= 2:55`** and visibility is **Public** or **Unlisted** (accessible without login).
- [ ] Set custom thumbnail to `docs/assets/youtube-thumb-16x9.png`.
