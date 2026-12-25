# TapeRoom 실험 및 검증 기록

## X01 — 공식 GRID LoL 플레이오프 1시리즈 메모리 스트리밍 타당성 스파이크 (완료)

- **관련 D ID / 설계일 / 상태:** D01 / 2026-12-20 KST / **완료 (PASS)**
- **가설과 반대 가설:**
  - *가설:* 공식 GRID LoL `.jsonl.zst` 스트림은 14분 이후에도 10명 전원 동시 `{x, y}` 좌표와 골드/오브젝트/바론 파워플레이를 2D 전술 리플레이가 가능한 해상도(평균 5초 이내)로 제공한다.
  - *반대 가설:* 좌표가 킬 이벤트 시점에만 간헐적으로 찍히거나 1–2명 부분 좌표만 존재해 부드러운 10명 2D 전술 리플레이를 만들 수 없다.
- **대상·표본·버전:** `cloud9esports/stl-hackathon-2026-grid-starter` (`main`) 중 `lol/events_3000374_grid.jsonl.zst` (2026-09-27 LCS Split 3 Playoffs, Team Liquid Alienware vs Cloud9 Kia, 4게임; 압축 `795,296 B`, 엔벨로프 `3,399`줄) + `meta/games.csv`.
- **실행 전 판정 기준:** 14분 이후 10명 동시 `{x, y}` 평균 간격 `<= 5.0s`, 팀 골드 시계열과 드래곤/바론/포탑 이벤트 추출 가능 시 PASS.
- **실제 결과 (직접 관측):**
  - Python `3.14.0` 표준 라이브러리 `compression.zstd` 메모리 해제 성공.
  - 맵 경계: `min (0.0, -300.0)` ~ `max (15000.0, 14700.0)`.
  - 47분 4세트(`c62ea672...`): **10명 동시 `{x, y}` 스냅샷 `1,192회` (부분 인원 `0회`)**, 14분 이후 `549회` (**평균 간격 `3.6s`**, 최대 `21s`). 1–3세트도 14분 이후 평균 `2.6s–3.2s` 간격.
  - 팀 `netWorth` 곡선 `1,212틱`: 실제 4세트에서 `+3,330G (15:17) → -3,780G (36:43) → +1,128G (45:44)` 2회 대역전 확인.
  - 중후반 핵심 필드 실존 확인: `baronPowerPlays`, `majorMoneyLead`/`majorMoneyDeficit`, `moneyDifference`, `forwardPercentage`, `visionScore`, `inventory`, `slayDragon`/`Baron`/`ElderDragon`/`RiftHerald`/`VoidGrub`, `destroyed-tower`, `destroyTurretPlate*`.
  - **중요 데이터 함정 포착:** (1) `3000374` 안에 `max_clock=0s` 빈 게임 ID 1개(취소/재시작 추정) 존재 → 0초/롤백 게임 필터 필수, (2) `visionScore`·`forwardPercentage`는 partial state에서 `None`이며 `includesFullState: true` (`64회`) 중심 → full-state + delta 병합기 필수.
- **판정 및 다음 행동:** **PASS.** D01 방향 확정. X02에서 전체 745시리즈(`1,697` 유효 게임) 파이프라인 구축 및 포지션/변곡점 정확도 검증으로 진입.

---

## X02 — 전체 745시리즈 파이프라인·포지션 추론·2026 LCS Split 3 변곡점 외부 타당성 검증 (완료)

- **관련 D ID / 설계일 / 상태:** D01, D03, L02 / 2026-12-20 KST / **완료 (PASS — 개선 과제 1건 도출)**
- **가설:** 결정적 Python 3.14 스트리밍 파이프라인이 745시리즈 전체를 3분 이내 처리하고, 포지션 추론 정확도 `>= 95%`, 그리고 2026 LCS Split 3 플레이오프 경기에서 자동 추출한 60초 변곡점이 실제 승패 전환 구간(오브젝트/바론/대형 골드 스윙)을 노이즈 없이 포착한다.
- **실제 관측 결과 (2026-12-20, `python -m pipeline.build`):**
  - **처리 규모·속도:** `745`시리즈 · **`1,682` 유효 게임** · **`3,363`개 14분+ 변곡점** 추출, 총 소요 시간 **`30.98초`** (초기 Windows 멀티프로세싱 2.5GB IPC 병목 + 시리즈 300–450 구간 비정상 `clock.currentSeconds` 이상치 2건을 포착·수정 후 달성).
  - **포지션 추론 정확도 (`16,820` 슬롯):** 첫 바위게 정글러 일치율 **`99.8%`** (`n=1,682`), 서포터 최저 CS 일치율 **`100.0%`**, 경기별 원시 추론과 정규 역할 일치율 **`97.3%`**.
  - **생성 팩 및 라이선스 감사:** `.local-data/taperoom-full.json` (`2,549 KB`, 120클립, gitignored) + `web/public/demo-pack.json` (`189 KB`, LCS 2026 집계 + Cloud9 Kia 대표 75초 LEAD FLIP 클립 5건, 서로 다른 5가지 Break Type 전부 커버). `npm run check:data` 통과(Git 유출 `0건`, §4(b) 5클립/95초 상한 준수).
  - **시간순 외부 타당성 백테스트 (Train: 2026-09-10 이전 → Test: LCS Split 3 Playoffs 4시리즈, `n=30` 변곡점):** 팀별 상위 2개 Break Type 적중률 **`76.7%`**(Top-1 `36.7%`), 단 전체 리그 공통 Top-2 기준선 역시 **`76.7%`**로 동일함.
- **정직한 해석 및 Phase 2 행동:** 포지션 추론·추출 속도·5종 클립 드라마는 목표를 크게 상회했으나, 거친 5분류 Break Type 빈도만으로는 팀별 Top-2가 전체 리그 기준선(바론/드래곤 집중)과 같다. Phase 2에서는 팀별 고유 변별력 지표(오브젝트 `-15s` 도착 인원 차, 15분 리드 전환율, 바론 파워플레이 골드 효율, 특정 사이드라인 취약 존)를 전면에 강화한다.

### X02 Follow-up — League-Relative Break Signals (2026-12-20)

- **Status / execution:** Complete. Re-ran `npm run pipeline` and passed the full `npm run verify` gate using the original time split and playoff sample.
- **Prediction definition added:** Ranked each team's break types by training-window team share minus training-window league share in percentage points; ties resolve by team count descending, then type name. League-expected hit rate is the sum of training league shares for the predicted type(s).
- **Observed results (4 teams, playoff `n=30`):** Existing team Top-1 `36.7%`, team Top-2 `76.7%`, and global Top-2 `76.7%` remain unchanged. Lift Top-1 matched `13.3%` vs league-expected `25.1%` (**edge `-11.8pp`**); lift Top-2 matched `36.7%` vs expected `42.3%` (**difference `-5.6pp`**). The added global Top-1 baseline was `46.7%`.
- **Pipeline / quality checks:** Processed `745` series, `1,682` valid games, and `3,363` 14m+ turning points in `29.6s`. `npm run verify` confirmed `0` GRID data leaks; Python tests `5/5`, web tests `7/7`, TypeScript checking, and the production build passed.
- **Honest interpretation / revised prediction:** The new signal can describe relative team differences, but lift-based hit rates were below league expectation on this holdout. The original Top-2 tie did not change; this sample does not support a claim that lift predicts better, so test a new time split or larger holdout before revisiting that conclusion.

### X02 Follow-up 2 — Post-D09 Tightened Pit Break Classification (2026-12-21)

- **Trigger & scope:** Without changing the time split (`Train: < 2026-09-10` → `Test: LCS Split 3 2026 Playoffs`, `n=30` breaks across `4` teams), D09 narrowed non-objective pit-kill radius from `3800` to `2600` units, prevented 3+ tower base pushes without Baron/Dragon kills from being misclassified as pit collapses, and included `-5s` pre-inflection objective kills.
- **Observed results (`python -m pipeline.build`, `40.04s`, `745` series · `1,682` valid games · `3,363` breaks):**
  - Team Top-1 `36.7%` vs Global Top-1 `36.7%`; Team Top-2 `66.7%` vs Global Top-2 `66.7%` (raw frequency still ties league baseline).
  - **Lift Top-1 matched `33.3%` vs league-expected `20.5%` (`+12.8pp` edge; previously `13.3%` vs `25.1%`, `-11.8pp`).**
  - **Lift Top-2 matched `53.3%` vs league-expected `43.1%` (`+10.2pp` edge; previously `36.7%` vs `42.3%`, `-5.6pp`).**
  - Role checks unchanged: `99.8%` first-scuttle jungler, `100.0%` support-lowest-CS, `97.3%` canonical role agreement (`16,820` slots).
- **Honest interpretation:** Eliminating the `3800`-unit mid-river misclassification removed label noise that had previously collapsed diverse team breaks into generic Baron counts. Even with positive holdout lift (`+12.8pp` Top-1, `+10.2pp` Top-2), `n=30` remains a small single-playoff sample, so TapeRoom continues to present break shares and lift strictly as descriptive scouting context rather than a win-prediction oracle.

### X02 Follow-up 3 — Full-Corpus `-15s` Pit Setup Signal & Rolling 2026 Multi-Team Backtest (2026-12-23, D15)

- **Trigger & scope:** Expanded `pipeline/build.py` to evaluate two full-corpus large-sample checks while leaving the `n=30` LCS Split 3 Playoff holdout intact:
  1. **`pitSetupSignal` across all parsed pit breaks (`n = 2,180` across `1,682` valid games):** Exact breakdown of `-15s` headcount inside the 4,200-unit pit zone (`outnumbered` / `tied` / `outnumbering`), conditional outnumbered break rate among unequal setups, and post-break gold swing comparison.
  2. **`rollingBacktest` across all 2026 series (`n = 819` breaks · `191` series · `21` teams):** Strict series-level expanding chronological evaluation (training only on strictly earlier series with `>= 8` prior team breaks and `>= 50` global breaks; zero same-series leakage).
- **Observed results (`python -m pipeline.build`, `31.89s`, `745` series · `1,682` valid games · `3,363` breaks · `demo-pack.json` `226 KB`):**
  - **Full-corpus `-15s` pit setup asymmetry (`n = 2,180`):** `39.9%` outnumbered (`869`), `32.8%` tied (`715`), `27.3%` outnumbering (`596`), average breaking delta **`-0.37` players**. Conditional on unequal `-15s` staging (`n = 1,465`), **`59.3%` (`869/1,465`) break on the outnumbered side** (`40.7%` when up in numbers). Post-break gold swing is virtually identical (`-3,119G` outnumbered vs `-3,130G` not outnumbered).
  - **Rolling 2026 chronological backtest (`n = 819` breaks / `191` series / `21` teams):** Team Top-1 `38.0%` vs Global Top-1 `39.4%`; Team Top-2 `66.3%` vs Global Top-2 `68.5%`; **Lift Top-1 `25.2%` vs `25.9%` expected (`-0.7pp`)**; **Lift Top-2 `46.4%` vs `45.7%` expected (`+0.7pp`)**.
  - **LCS Split 3 Playoff holdout (`n = 30`, unchanged):** Lift Top-1 `33.3%` vs `20.5%` expected (`+12.8pp`), Lift Top-2 `53.3%` vs `43.1%` expected (`+10.2pp`).
- **Honest interpretation:** The large-sample rolling 2026 evaluation (`n = 819`) shows that coarse 5-class break-type lift does **not** beat league baselines predictively across a full multi-region season (`-0.7pp` Top-1, `+0.7pp` Top-2) — confirming that TapeRoom is right to frame team break profiles and lift strictly as **descriptive film-study diagnostics** rather than a win-prediction oracle. Conversely, the full-corpus `-15s` staging signal across `1,465` unequal objective setups (**`59.3%` outnumbered breaks**, `869` vs `596`, avg delta `-0.37` players) empirically grounds TapeRoom's core `Setup −15s` 4,200-unit 2D tactical ring.

---

## X03 — Optional external cold test (uncollected)

- **Status (2026-12-20 KST, D01 → D06):** No independent feedback collected. This research is optional; neither participation nor a passing result is required for UI work or submission. Keep AI and self-review separate from participant evidence.
- **원래 계획:** LoL/e스포츠 또는 개발 배경의 독립 외부인 2명 이상에게 긴 설명 없이 1문장 훅 + 2D 전술 리플레이 프로토타입을 보여주고 10초 이해 여부·불편 지점·기억에 남는 차이를 원문 기록.
- **2026-12-20 상태 갱신:** 솔로 참여 환경에서 독립 외부인 테스트 협조가 어려워 `미수집`으로 정직하게 유지한다. 본 항목을 AI 리뷰나 본인 점검으로 대체해 통과로 표기하지 않으며, 회고 시에도 독립 외부인 피드백 `0명(미수집)`으로 명시한다. 대신 외부 객관성을 보완하기 위해 X04(실제 LCS VOD 교차 대조 + 무음/Squint/시크릿 창 점검)를 신설한다.

---

## X04 — 솔로 객관화 검증: 실제 LCS 2026 경기 기록 교차 대조 및 1차 스크리닝 테스트 (진행 중 · X04-1/2/4 완료)

- **관련 D ID / 설계일 / 상태:** D01, D06, L02, L03 / 2026-12-20 KST → 2026-12-21 KST / **부분 완료 (X04-1 PASS · X04-2 PASS · X04-4 PASS · X04-3 영상 촬영 후 대기)**
- **성격 구분:** 독립 외부인 테스트(X03)의 대체 통과가 아니라, **외부 1차 자료(공개 LCS 2026 경기 기록·공식 VOD) 대조 + 정량 스크리닝 점검**으로 기록한다.
- **X04-1 실제 LCS 2026 공개 경기 기록 교차 대조 결과 (2026-12-21 KST · PASS):**
  - `demo-pack.json`에 수록된 5개 2026 LCS 플레이오프 클립 전체를 공개 기록(`gol.gg`, `Liquipedia`, `escorenews`, `strafe`, LCS 공식 YouTube)과 대조:
    1. **`2953533` (`2026-05-23` LCS Split 2 Playoffs G2 · Cloud9 Kia vs FlyQuest):** 공개 기록 `Cloud9 승 / 31:52` vs GRID `31:49`(3초 차). `Thanatos(Yorick)`, `APA(Annie)`, `Zven(Ashe)`, `Vulcan(Seraphine)` 일치. TapeRoom 자동 추출 `31:00–31:49`(`5-0 한타 + 4타워`, `-7,092G`, `+3.2k → -3.9k`)가 실제 경기 종료 역전 구간을 정확히 포착.
    2. **`2958257` (`2026-06-07` LCS Split 2 Playoffs G1 · LYON vs Cloud9 Kia):** 공개 기록 `LYON 승(시리즈 3-0)`, `Berserker(Lucian)·Isles(Milio)` vs `Zven(Senna)·Vulcan(Nautilus)` 일치. `42:00–43:00`(`3타워 + 5-0 한타`, `-4,960G`)이 43분 종료 구간을 포착.
    3. **`3000374` (`2026-09-27` LCS Split 3 Playoffs G4 · Team Liquid Alienware vs Cloud9 Kia):** 공개 기록 `TL 역전승(3-1 마감) / 47:04` vs GRID `47:01`(3초 차). 10인 챔피언(`Ambessa·Pantheon·Lissandra·Ashe·Seraphine` vs `Olaf·Skarner·Aurora·Caitlyn·Bard`) 100% 일치. `19:30–20:30`(`드래곤 + 1타워 + 4-1 한타`, `-5,038G`)이 중반 C9의 드래곤 역전 변곡점을 정확히 포착.
    4. **`3000378` (`2026-10-03` LCS Split 3 Playoffs G2 & G4 · Cloud9 Kia vs LYON):** 공개 기록 G2(`Tactical Yunara·Lulu·Gnar·Skarner·Aurora`) 및 G4(`Dhokla Garen·Trundle·Ryze·Jinx·Alistar` vs `Renekton·Vi·Taliyah·Aphelios·Thresh`) 10인 로스터 및 자동 포지션 추론 100% 일치.
    5. **`3000372` (`2026-09-19` LCS Split 3 Playoffs Upper Semifinal G1 · LYON vs Cloud9 Kia, D09 신규 편입):** 공개 기록(`escorenews`, `strafe`, `lolesports`) `2026-09-19 Cloud9 3-1 승` 일치. `29:00–30:00`(`Baron Nashor + 3-1 fight`, `-2,727G`, `BARON · 4v5 @ -15s`)이 실제 바론 처치(`Thanatos`) 및 역전 구간을 정확히 포착.
    6. **`2980509` (`2026-09-12` LCS Split 3 Playoffs Upper Quarterfinal G2 · Cloud9 Kia vs Shopify Rebellion, D09 신규 편입):** 공개 기록(`escorenews`, `ggscore`, `lolesports`) `2026-09-12 Cloud9 3-0 승` 및 10인 로스터(`Thanatos/Blaber/Loki/Tactical/Vulcan` vs `Fudge/Contractz/Zinie/Bvoy/Zeyzal`) 100% 일치. `19:30–20:30`(`2-0 fight`, `-4,244G` Non-Flip, 탑 사이드라인 고립 좌표 `[2744, 12613]`) 포착.
  - *D09 반영 후 `2953533` G2(`C9 vs FLY · 31:00`, `4 Towers + 5-0 fight`)는 `BARON_SETUP_COLLAPSE` 오분류에서 `TOWER_TEMPO_COLLAPSE`로 정정되었으며, 호스팅 5클립이 서로 다른 5개 2026 LCS 팀(`Team Liquid`, `LYON`, `FlyQuest`, `Shopify Rebellion`, `Cloud9 Kia`)과 5종 Break Type을 1:1 커버함을 확인.*
  - *정직한 범위 한계:* 위 검증은 공개 경기 기록(날짜·승패·경기 시간·10인 조합·종료/역전 시점)과의 교차 대조이며, 인간 분석가의 영상 프레임 단위 전수 시청 및 무음 30초 영상 검토는 영상 제작 후 X04-3에서 수행한다.
- **X04-2 `300×200px` Squint Test 결과 (2026-12-21 KST · PASS):**
  - 초기 검수: 기존 `devpost-cover-3x2.png`(`1500×1000`) 및 `film-room-1440x900.png` 축소 검증 PASS.
  - **D11 재검수 (2026-12-21 KST · PASS):** D09/D10 반영 후 재생성한 `devpost-cover-3x2.png`(`1500×1000`)와 `youtube-thumb-16x9.png`(`1920×1080`) 축소 검수 PASS.
  - **D16 재검수 (2026-12-25 KST · PASS):** P0+P1(`D12–D15`) 반영 후 재생성한 7종 자산 전체 육안 검수 + `300×200px` Squint Test PASS — `LINKED BANS`가 `Ryze 2× / Lee Sin 1× / Seraphine 1× Dragon enabler`로 교정되었고, Slide 2 `LYON` 바론 `4.2k SETUP ZONE`의 `Lulu` 라벨 겹침 제거 및 Slide 3 좌·우 `FlyQuest G2` 1:1 일치 확인.
  - **D19 재검수 (2026-12-25 KST · PASS):** `D18`(12팀 `Season 2D Map ↔ Replay` 토글, 5클립 퀵 스위처, 역할 균형 시뮬레이션, 브리프 중복 제거) 및 **Episode 13**(`D19`, 영문 PyCharm 2026.3 + Air/Junie `−15s` 미합류/사망 자동 진단 & 호박색 `10.3k` 지연 회전선) 반영 후 7종 자산 전체 재생성 + `300×200px` Squint Test PASS. Slide 4 좌측 PyCharm Run Config(`Tests 54 passed (54) / built in 753ms`)와 Air Episode 13 디프(`6 files changed · GPT-6.3 Astra Medium · Brave · JetBrains AI`) 100% 영문 UI 및 `54/54` 수치 일치 육안 확인.
- **X04-4 비로그인 시크릿 창 라이브 배포 검증 (2026-12-25 KST `59f1a2f` · PASS):**
  - 실제 공개 GitHub Pages URL(`https://piecemakerz.github.io/TapeRoom/`, 배포 커밋 `59f1a2f`, Actions run `51739838560` `success`)을 비로그인 격리 Chromium 컨텍스트(`1440×900`, `1366×768`, `390×844`)에서 직접 검증:
  - 페이지 HTTP `200`, `./demo-pack.json` HTTP `200` (`227 KB`), 콘솔·페이지·네트워크 오류 `0건`, 3개 뷰포트(`1440`/`1366`/`390`) 가로 넘침 `0px`.
  - D18 + Episode 13(`D19`) 신규 항목 라이브 실증 통과:
    1. **Episode 13 `−15s` 지연 벡터·미합류 진단 (`TL` & `LYON`):** `Setup −15s 19:15`에서 `.late-setup-vector` 2건 + `10.3k` 거리 배지 + `Missing @ −15s: MID Lissandra (10.3k) · JGL Pantheon (5.0k)` 확인; 하단 4개 퀵 컷(`▶ LYON Baron`) 클릭 후 `LYON 28:45`에서 `Missing @ −15s: JGL Wukong (DEAD · no Smite)` 확인.
    2. **전 12팀 `Season 2D Map ↔ 60s Replay` 전환:** `LYON`에서 `Season 2D Map (35)` 클릭 시 집계 2D 시즌 맵 표시 및 `← Back to 60s Replay` 복귀 확인.
    3. **공유 URL 딥링크·중복 제거 프린트 브리프:** 콜드 로드(`?team=340&clip=2953533-g2-tp1&view=planner&g=2&locks=1:Ambessa,2:Jayce`)에서 `Counter FlyQuest` · `2 locked · 2 manual` · `Latest 2026 starters` · `.pinch-radar` 폴드 내 100% 노출(`bottomY=853 <= 900`) · 프린트 브리프 `Manual · Burned champions (2): G1: Ambessa · G2: Jayce.` 및 중복 `60-second gold swing:` `0건` 확인. *(이전 `605cd79` run `51693450755`, `bdef3ce` run `51690345665`, `b31c47f` 검증도 PASS.)*
- **남은 항목 (X04-3):**
  - **X04-3 무음(Mute) 30초 영상 테스트:** `< 3분` 데모 영상 녹화 후 소리 없이 앞 30초 전달력 점검.
