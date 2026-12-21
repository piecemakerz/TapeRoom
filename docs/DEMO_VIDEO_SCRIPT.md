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
  3. Briefly highlight the Opponent dropdown showing **5 distinct 2026 LCS Playoff teams** with 2D cuts (`Team Liquid`, `LYON`, `FlyQuest`, `Shopify Rebellion`, `Cloud9 Kia`) plus 7 season-profile teams.
- **On-screen caption:** `4.2K SETUP ZONE · ACTOR ⚔ TARGET KILLS · LIVE PIT DISTANCE VECTOR`
- **Voiceover:** *"TapeRoom streams all 10 players' simultaneous `{x, y}` coordinates, turrets, vision, and gold curves directly from GRID `.jsonl.zst` files. At minus-15 seconds, the 4,200-unit setup zone ring lets you verify 3v5 or 4v5 headcounts right on the map — and clicking any side-lineup player draws their exact rotation distance to Baron or Dragon."*

### `0:55 – 1:35` · Break-Linked Fearless Bo3/Bo5 War Room, Pinch Radar & Print Brief
- **Visual:**
  1. Switch back to **`Team Liquid Alienware`** (or **`FlyQuest`**) and click **`Open Fearless Draft →`** (highlight that **the 2D tactical film stays mounted right beside the draft board**!).
  2. Point out the **break-linked target ban tags** (`2× Dragon enabler`, `4× Dragon breaks`, or LYON's `10× Baron enabler` on Rumble) with transparent descriptive co-occurrence disclosure.
  3. Click **`G2`**, lock **`Ryze`** and **`Jarvan IV`** manually (`2 locked · 2 manual`), watch the **5-role Fearless Pinch Radar** drop live (`JGL 6→5`, `MID 7→6`; or switch to `FlyQuest`/`Disguised` to show **`PINCH`** / **`THIN`** role alerts!), and click **`Opponent`** vs **`C9 Pool`** to inspect authentic **2026 latest starting rosters** (`Morgan/Josedeodo/Quid/Yeon/CoreJJ` & `Thanatos/Blaber/Loki/Tactical/Vulcan`).
  4. Switch dropdown to **`Cloud9 Kia`** to show **Self-Scout mode** (`Likely bans against us`), then click **`Copy Brief`** and briefly preview **`Print Brief`** clean black-on-white 1-page layout with pinch targets and the GRID/Riot notice.
- **On-screen caption:** `BREAK-LINKED BANS · 5-ROLE FEARLESS PINCH RADAR · 1-CLICK PRINT BRIEF`
- **Voiceover:** *"Without leaving the replay, coaches open the linked Fearless Draft War Room right beside the 2D map. Target bans surface 2026 break-pattern co-occurrence honestly, the 5-role Pinch Radar flags which opponent lane runs dry first across Bo3 or Bo5 locks, and one click exports a clean Markdown or print-ready coach brief."*

### `1:35 – 2:15` · Under the Hood: Python 3.14 Pipeline + PyCharm / Air / Junie Story
- **Visual:**
  1. Switch to **PyCharm 2026.3** showing `.idea/runConfigurations/`, `.junie/guidelines.md`, `.aiignore`, and terminal output: `745 series · 1,682 valid games · 3,363 breaks` · `99.8% first-scuttle jungler · 100.0% support-CS` · `0 GRID leaks` · `8 Python · 43 Vitest · 5 Playwright Chromium E2E across 7 viewports`.
  2. Show **JetBrains Air + Junie** multi-model session history (`Claude Opus 5.5` for league-lift & strict time-split Playoff backtest — where tightening Baron pit classification later flipped holdout lift from `-11.8pp` to `+12.8pp` on `n=30`; `GPT-6.3 Astra` for cartographic SVG replay, before/after visual QA across `1920×1080` to `360×800`, and Playwright E2E).
- **On-screen caption:** `745 SERIES (ZERO PIP DEPS) · 0 GRID LEAKS · PYCHARM + AIR + JUNIE`
- **Voiceover:** *"Under the hood, a zero-dependency Python 3.14 streaming pipeline processes all 745 GRID series — 1,682 valid games — while automated license guards and `.junie/guidelines.md` enforce zero raw data leaks in Git. Using PyCharm 2026.3, JetBrains Air, and Junie, we orchestrated Claude Opus 5.5 for honest time-split backtesting and GPT-6.3 Astra for our cartographic SVG renderer and 7-viewport Playwright E2E suite."*

### `2:15 – 2:30` · Closing CTA
- **Visual:** Return to the crisp `TapeRoom` cover frame (`devpost-cover-3x2.png` / live app) with GitHub URL, live GitHub Pages demo URL, and MIT + GRID/Riot attribution line.
- **On-screen caption:** `TAPEROOM · TRY THE ZERO-INSTALL DEMO · CLOUD9 × JETBRAINS 2026`
- **Voiceover:** *"TapeRoom turns 40 hours of pro LoL telemetry into 60 seconds of clear tactical decisions — ready to test with zero installs in your browser. Thanks for watching!"*

---

## Pre-Upload Silent 30-Second Check (X04-3)

- [ ] Watch `0:00–0:30` with **audio completely muted**: can a judge immediately see (1) 10 moving champions on a 2D LoL map, (2) a real Blue↔Red gold reversal, and (3) the connection to Fearless Draft?
- [ ] Confirm video length is strictly **`<= 2:55`** and visibility is **Public** or **Unlisted** (accessible without login).
- [ ] Set custom thumbnail to `docs/assets/youtube-thumb-16x9.png`.
