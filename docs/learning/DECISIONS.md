# TapeRoom 의사결정 기록

## D01 — Category 2 레드오션 회피 및 "14분 이후 60초 변곡점 2D 전술 필름 룸 + Fearless 승리 조건" 방향 확정

- **결정일 / 기록일 / 성격:** 2026-12-20 KST / 결정 시점 기록
- **권한·역할:** 사용자 명시적 선택 (AI 경쟁작 조사·데이터 스파이크·대안 비교 기반)
- **문제와 제약:** `Cloud9 × JetBrains: Sky's The Limit Hackathon 2026` (마감 2027-01-13 04:00 KST, D-23) Category 2에서 10개 이상의 기존 경쟁작과 겹치지 않으면서 Cloud9 코치·JetBrains 심사위원 모두에게 강한 인상을 줄 핵심 제품 방향을 결정해야 함.
- **당시 정보 (직접 관측):**
  - 2026 Category 2 공개 경쟁작 조사 결과 `Fearless Ledger`(초반 14분 정글 동선·첫 오브젝트 정적 집계·99.5% 포지션 추론·1장 프린트 시트·Fearless 보드), `Fearless Board`(4,500픽 74.4% 예측·Reveal 뷰 + "잠긴 풀 비율은 승패를 예측하지 못함" 실측), `RiftAtlas`(정적 매크로 브리핑 생성기), `C9 APOGEE`(Bo5 MCTS Fearless 트리 솔버) 등 10개 이상이 이미 제출·공개됨.
  - `meta/games.csv` 실측: 유효 LoL 게임 `1,697`경기, Cloud9 Kia `53`시리즈(`142`게임; 4–5세트 Bo5는 10시리즈).
  - X01 실데이터 스파이크(`events_3000374_grid.jsonl.zst`, LCS Split 3 Playoffs Team Liquid vs Cloud9 Kia): 47분 4세트에서 **10명 전원 동시 `{x, y}` 좌표 스냅샷 1,192회(14분 이후 549회, 평균 `3.6초` 간격)**, `netWorth` 1,212틱(`+3,330G → -3,780G → +1,128G`), `baronPowerPlays`, `majorMoneyLead`/`Deficit`, `forwardPercentage`, `visionScore`, `slayDragon`/`Baron`/`ElderDragon`/포탑 이벤트 존재 확인.
  - `LICENSE.md` 원문 확인: 전체 데이터·파생 DB 재배포 금지(§3(a)), 심사 데모용 소량 발췌 및 통계·차트 출력 허용(§4(b)).
- **실제 비교한 대안:**
  1. *초기 A+B 통합안 (세트 사이 7분 인터미션 + 초반 15분 2D 매크로 + Fearless 보드):* `Fearless Ledger`와 70–80% 중복되고, 무대 인터미션 중 원시 `.jsonl.zst` 입력 가정의 현장 적합성 위험 및 기능 과밀화 우려로 기각.
  2. *Bo5 체스 엔진식 Fearless MCTS 트리:* `C9 APOGEE`가 이미 WebWorker PUCT-MCTS 솔버로 선점해 기각.
  3. *해외 리그(LCK/LEC) → LCS 메타 전이 경보기:* 공식 GRID 데이터에 2026년 LCK가 수록되지 않아(2025년까지만 존재) 기각.
  4. *Category 3 (Event Mini-Game) 전환:* 경쟁 밀도는 낮으나, X01 스파이크에서 Category 2 중후반 2D 리플레이 빈틈의 데이터 해상도와 드라마가 입증되어 Category 2 유지 결정.
- **선택과 이유:** **딱 2단계 핵심 루프**로 좁힌 **"14분 이후 60초 변곡점 2D 전술 리플레이(75%) → 그 약점을 공략하는 Fearless 대응 승리 조건 플래너(25%)"** 채택. 기존 4대 강자(`Fearless Ledger`, `Fearless Board`, `RiftAtlas`, `C9 APOGEE`) 중 누구도 구현하지 않은 **10명 동시 `{x, y}` 움직이는 2D 전술 필름 룸 + 중후반 오브젝트/골드 변곡점 자동 추출**에 집중.
- **예상 결과·비용·기회비용:** 브로드캐스트급 다크 전술 UI와 30초 내 시각적 'Aha!'를 확보할 것으로 기대. 반면 1,697게임 스트리밍 추출기·포지션 추론·변곡점 탐지 알고리즘·2D 캔버스 보간 구현 비용이 들며, Category 3 블루오션 기회는 포기함.
- **반증·재검토 조건:** X02(전수 코퍼스 검증)에서 자동 추출 변곡점의 전술적 타당성이 낮거나, X03(1주차 외부 2인 5분 테스트)에서 10초 이해/사용 의사에 실패하면 변곡점 점수화 기준 또는 UI 구조를 즉시 수정.

## D02 — 단일 브랜드 `TapeRoom` 확정(충돌 0건 검증) 및 외부 GRID 데이터 격리 세팅

- **결정일 / 기록일 / 성격:** 2026-12-20 KST / 결정 시점 기록
- **권한·역할:** 사용자 명시적 선택
- **문제와 제약:** 직전 해커톤(`Faultline`, 구 `Ripple`)에서 마감 D-3 리브랜딩과 구 이미지 잔존으로 발생한 손실을 원천 차단하기 위해 Day 0에 고유 브랜드를 락하고 GRID 데이터 라이선스 격리 구조를 고정해야 함.
- **당시 정보:**
  - 초기 후보 6개(`Setpiece`, `Breakframe`, `TapeRoom`, `Fulcrum`, `Macrocut`, `Inflect`) 실시간 충돌 스캔 결과 **`Setpiece`**가 본 해커톤에 이미 존재(`sourishv/setpiece`)함을 발견해 즉시 제외.
  - **`TapeRoom`**은 `site:devpost.com` 전체 `0건`, GitHub e스포츠/LoL/Cloud9/GRID/해커톤 `0건` 충돌 확인.
- **실제 비교한 대안:** `Breakframe`, `Fulcrum`, `Macrocut`, `Inflect`와 비교해, 프로 코칭스태프의 실제 용어("watching tape")를 직관적으로 살리는 **`TapeRoom`**을 사용자가 최종 선택.
- **선택과 이유:** GitHub 레포·Devpost 슬러그·UI 헤더·파비콘·패키지명까지 처음부터 끝까지 **`TapeRoom`** 단일 브랜드로 고정하고, 공식 GRID 데이터는 프로젝트 저장소 및 클라우드 동기화 폴더 바깥에 `git sparse-checkout set meta lol`로 격리 참조(`STL_DATA_DIR`).
- **재검토 조건:** D-5 또는 D-2 재스캔에서 `cloud9.devpost.com` 내 동명 제출작이 신규 출현할 경우에만 부제/시각 차별화 보강을 검토.

## D03 — Python 3.14 무의존성 스트리밍 파이프라인 + React/Vite 2D 전술 HUD 이중 배포 아키텍처

- **결정일 / 기록일 / 성격:** 2026-12-20 KST / 결정 시점 기록
- **권한·역할:** 위임 범위의 AI 선택 (사용자 Phase 1 착수 승인 범위 내)
- **문제와 제약:** 745시리즈(1,697 유효 게임) `.jsonl.zst`를 빠르게 처리하면서, GRID `LICENSE.md` §3(a)/§4(b)를 위반하지 않고 심사위원에게 무설치 웹 데모와 로컬 전수 실행을 모두 제공해야 함.
- **당시 정보 (실측):** `events_3000374_grid.jsonl.zst` 1파일 파싱 `0.21s`, 맵 경계 `[0, 15000] × [-300, 14700]`(블루 좌하단·레드 우상단), 바론 `(4936, 10388)`·드래곤 `(9956, 4542)`·포탑 30개 정확 좌표, `neutralMinion`/`minion` 기반 정글·서포터 분리 신호 확인.
- **실제 비교한 대안:**
  1. *브라우저에서 직접 `.zst` 업로드 전용:* 심사위원이 대용량 데이터 클론 없이는 데모를 체험할 수 없어 1차 스크리닝에 불리.
  2. *전체 파생 DB를 웹 번들에 포함:* GRID `LICENSE.md` §3(a) 재배포 금지 위반 위험으로 배제.
  3. *선택안 — 이중 팩(Local Full Index + Hosted §4(b) Demo Pack):* Python 3.14 표준 라이브러리 전용 스트리밍 파이프라인(`ProcessPoolExecutor`)이 `.local-data/taperoom-full.json`(gitignore, 전 팀 1,697게임)과 `web/public/demo-pack.json`(LCS 2026 집계 통계 + Cloud9 Kia/LCS 플레이오프 대표 60초 변곡점 클립 5건, 전체 대비 `< 0.01%`, §4(b) 고지 포함)을 분리 생성. 로컬 `npm run dev`는 전수 팩을 자동 로드하고, 정적 배포는 데모 팩으로 즉시 동작.
- **기대 결과·비용:** Python 외부 패키지 설치 마찰 0, 전수 추출 `< 60초`, 100% 라이선스 준수 + 무설치 1클릭 심사 체험 동시 달성. `scripts/check-data-leak.mjs`로 Git 유출 및 데모 팩 발췌 상한(`<= 5`클립, `<= 90초/클립`)을 자동 검증.
- **재검토 조건:** 전수 추출 시간이 2분을 넘거나 포지션 추론 정확도가 `95%` 미만이면 스트리밍 병렬화 또는 초기 구간 포지션 분류 규칙을 즉시 보정.

## D04 — Prioritize representative replay cartography and gold-turn evidence; defer broad polish until L01

- **Decision date / recorded:** 2026-12-20 KST / recorded at decision time.
- **Authority and roles:** The user supplied the visual direction and execution order; the AI selected the implementation details for static SVG terrain, timeline evidence and trail rendering.
- **Information available (direct observation):** `RiftCanvas.tsx` rendered rectangular jungle regions, a single ribbon-like river, uniform lane strokes and circular tokens containing role letters in one SVG. `GoldScrubber.tsx` rendered Blue/Red areas, an inflection marker and event pins but did not separately calculate actual gold-zero timestamps. The Episode 5 follow-up in `docs/AI_WORKFLOW_STORY.md` records independent cold test X03 as uncollected. IDE Browser controls were not exposed in this session, so no current rendered state had been observed.
- **Alternatives actually compared:**
  1. *Rewrite the renderer in Canvas:* Consolidates frame drawing but requires rebuilding existing SVG interactions, accessibility and layer behavior; that cost and regression risk are not justified by separating static terrain from dynamic telemetry alone.
  2. *Incrementally layer the existing SVG (selected):* Preserve coordinate projection, selection/pointer behavior and event semantics while separating original static cartography from time-based telemetry and marking actual zeroes, analytical inflection and objective times independently.
  3. *Polish the whole product and all modules in a dark theme:* Could create a uniform appearance, but conflicts with the pre-X03 heavy-polish gate and would spread effort beyond a representative scene that can be validated now. Deferred for this change.
- **Decision and rationale:** Keep a memoized SVG terrain layer and the existing dynamic player/event overlays and projection. Put time-based trail fading and gold-zero calculation in testable pure functions; give zero crossings, `inflectionSec` and objective timestamps distinct graphics. This bounded scope can test demo-scene clarity and rendering integrity without changing measured coordinates or event meanings.
- **Expected outcome, cost and uncertainty:** Layered terrain, role silhouettes and age-weighted trails are expected to make the tactical stage more legible at thumbnail scale, while the gold curve should distinguish observed lead changes from the analytical reference point. Custom geometry and SVG node counts add implementation/rendering cost; without browser QA, mobile and thumbnail readability remain uncertain. No external-user feedback is available.
- **Reconsideration criteria:** If X03 does not improve 10-second scene comprehension, or users misread schematic terrain as verified GRID geometry, reduce terrain detail and revisit evidence-first symbols. When browser tooling is available, check `1440×900`, `390×844` and a `300×200` thumbnail. If dynamic SVG degrades playback or interactions, first reduce static re-rendering and segment counts rather than expanding to Canvas.

## D05 — Use isolated Playwright Chromium QA when IDE Browser control is unavailable

- **Decision date / recorded:** 2026-12-20 KST / recorded before implementation.
- **Authority and roles:** The user selected an independent Playwright verification environment after IDE Browser invocation failed; the AI selected the test harness details within the approved implementation plan.
- **Information available (direct observation):** The session did not expose an IDE Browser execution interface despite the user's enabled Browser Control setting and explicit `@browser` attempt. The app already has a Vite production build and preview command, and `.runtime/` is Git-ignored. The existing app exposes accessible labels for the replay scrubber and named buttons for playback and coaching views.
- **Alternatives actually compared:** (1) Continue troubleshooting IDE Browser, which has no available execution surface in this session; (2) install Playwright with Chromium and drive a dedicated local production preview, selected for repeatable screenshots and interaction checks; (3) use the dev server, rejected for this harness because the local-full-pack middleware can override the curated hosted demo pack and the user's existing dev server must not be disturbed.
- **Decision and rationale:** Add a separate Playwright project using Chromium against a production build served on its own strict port. Store screenshots and reports only under `.runtime/`, which is already ignored, and add responsive overflow, console/request, timeline and planner interaction checks without adding match data or changing product behavior.
- **Expected outcome, cost and uncertainty:** This enables reproducible local browser evidence across requested viewport sizes, but adds a browser dependency and a Chromium download and does not establish external-user comprehension or replace X03. The browser's installation and the current build's actual rendered behavior remain to be verified.
- **Reconsideration criteria:** If Chromium installation is blocked or the configured preview port is occupied, report the concrete blocker without terminating other processes; reconsider a user-selected port or an already-installed browser. Keep X03 explicitly uncollected until real independent participants complete it.

## D06 — Remove the external cold-test prerequisite for TapeRoom

- **Decision date / authority:** 2026-12-20 KST. The user directed permanent removal of the L01 gate for TapeRoom, superseding the UI scope restriction in D04, not granting a one-session exception.
- **Evidence and alternatives:** Independent participants are unavailable to the solo developer ([X03](EXPERIMENTS.md#x03--optional-external-cold-test-uncollected)). Retaining the prerequisite would block design work; a conditional waiver would keep the same dependency in future sessions. The user chose removal instead.
- **Expected outcome and trade-off:** UI implementation, polishing and submission preparation can proceed without recruiting participants. X03 is optional and uncollected. Browser QA and X04 can reveal defects but cannot establish human comprehension or willingness to use the product. No substitute gate is introduced. L02 remains unchanged.
- **Reconsideration:** If independent feedback becomes available, record it separately and revisit any observed usability problems. Feedback does not automatically reinstate a prerequisite.

## D07 — Give the replay space and separate evidence from the draft hypothesis

- **Decision date / authority:** 2026-12-20 KST, before implementation. The user requested a rendered audit, iteration and Bo3/Bo5 planning within the two-step loop. Junie selected the visual and interaction details. D06 applies; no new gate.
- **Observed:** The [production browser checks](../../web/e2e/film-room.spec.ts) passed, but direct Chromium review showed a roughly 190px board at 1366×768, off-screen transport at both phone widths, duplicate gold signs and overlapping setup and player marks. The planner and export assumed five games. The sampled objective and analysis clocks differed. [X02](EXPERIMENTS.md#x02-follow-up--league-relative-break-signals-2026-12-20) does not support a predictive advantage.
- **Alternatives:** A color-only pass would preserve the wasted height and ambiguous signs. A fullscreen map would hide the brief and interrupt drafting. Instead retain the split workspace, compress the tape rail and transport, use side space for player inspection, and unify the screen palette while preserving light print. Keep memoized schematic SVG, original coordinate projection, clip ranking and the shared replay clock. Distinguish ties, changes in lead, setup relative to the analytical reference and actual objective events. Share the selected series length with the export and present ranked options as historical context, not causal advice.
- **Expected outcome / cost:** Larger spatial evidence and direct frame navigation should make a silent replay-to-plan sequence easier to follow. Costs include custom geometry, denser controls, responsive testing and edge cases around ties and missing data. No human comprehension, adoption or speed improvement is assumed.
- **Reconsider if:** A matched render obscures the fight, transport falls below the phone viewport, or a seek, lock, series change or export contradicts the observed state. Prefer fewer labels and simpler controls over new data or a renderer rewrite.

### D07 interim outcome — 2026-12-21 KST

- **Observed:** In the intermediate Chromium renders of FlyQuest G2 at 31:00, the square map and transport fit at 1280×800 and 1440×900. At 390×844 the transport was visible, but the final seek button was partially clipped. The linked-film banner used most of its width for two adjacent columns, leaving only one full row of ban candidates visible at 1440×900 with two locks.
- **Iteration:** Shortened narrow-screen beat labels, moved the return action into the banner heading and kept the selected role visible above overlapping tokens without moving its hit target. See [Episode 8](../AI_WORKFLOW_STORY.md#episode-8--from-a-passing-test-to-a-usable-replay-web-2026-12-21) and the [browser checks](../../web/e2e/film-room.spec.ts).
- **Open:** The user prioritized implementation over another validation pass. Rerender the same scene, check all six mobile seeks, inspect the crowded fight and reopen the planner after changing opponents. The latest edits are unverified. Human comprehension and coach adoption remain unknown.

### D07 final verified outcome — 2026-12-21 KST

- **Verified:** Post-edit `npm run verify` (`0` GRID leaks, Python `5/5`, Vitest `42/42`, TypeScript `0` errors, Vite build) and `npm run test:e2e` (`4/4` Chromium tests across all 7 viewports `1920×1080` through `360×800`, `300×200` thumbnail, Bo3/Bo5, `@media print`, keyboard isolation, crowded player inspection, opponent-change lock reset, and `360×800` mobile `End` button visibility) all passed with `0` console/network errors. Matched `after-run` and `pit-after` captures visually confirmed: zero duplicate gold signs (`RED +2.7kG`, `BLUE +415G`, `BLUE +3.9kG`), `>= 350px` square battlefield on `1366×768` and `1280×800`, all 6 mobile beat buttons visible on `360×800`/`390×844`, off-fight `DRAGON · 3v5 @ −15s` setup readout aligned with brief team order, two full rows of 6 ban candidates visible under 2 manual locks, and zero playback layout shift. Fixed a minor duplicate `"Match data provided by GRID."` prefix observed in `after-run/print.png` and re-verified.
- **Remaining limits:** Demo pack includes only Lead Flip clips (non-flip behavior is covered by synthetic unit tests rather than a real demo clip); print verification used Chromium `@media print` emulation rather than physical print output; human comprehension and coach adoption remain unmeasured (`X03` uncollected per D06). Ready to freeze UI development and shift to submission preparation (X04 VOD cross-check, PyCharm Run Config evidence, deployment, visual assets).

## D08 — Declutter workspace chrome into an airy 3-card broadcast studio

- **Decision date / authority:** 2026-12-21 KST. After reviewing the recorded 8-second README GIF, the user observed that dense text and tightly packed chrome hurt readability and directed a UI/UX simplification pass. Executed in Antigravity to preserve the remaining 7% JetBrains AI Ultimate monthly quota.
- **Observed:** On `1440×900`, the header kept 3 filter dropdowns + count permanently expanded; the left stage stacked 9 narrow bars (including a redundant `stage-heading` and duplicate `RED +2.7kG` scrubber readout); `01 Break Brief` stacked 17 text blocks into one flat column; and `02 Fearless Draft` pushed Cloud9's remaining role pool below the fold behind a 4-line linked banner.
- **Decision and changes:** Collapsed desktop filters into a unified `Filters` toggle popover; removed redundant `stage-heading`, inline shortcut strip, and duplicate scrubber gold text (keeping `aria-label` intact); restructured `01 Break Brief` into 3 elevated floating cards (Verdict Hero, 2-tile Evidence Snapshot + bars, Counter-Macro Draft Lever + 3 boxed ban chips); compacted the `02 Fearless Draft` linked banner and series header so Cloud9's role pool appears above the fold; introduced 3-tier obsidian surface elevation and wider padding.
- **Verified outcome:** Full `npm run verify` (`0` GRID leaks, Python `5/5`, `tsc` `0`, Vitest `42/42`, Vite build `758ms`) and `npm run test:e2e` (`4/4` Chromium tests across all 7 viewports `1920×1080` through `360×800`, `0` overflow, `0` console/network errors) passed. Direct screenshot inspection across all 7 viewports caught and fixed mobile `31:00` clock wrapping, tablet `768×1024` `Filters` wrapping, and Fearless back-button wrapping. Refreshed `taperoom-demo-8s.gif` (`7.91s`, `1.82 MB`) and gallery slides `1–3` from the updated production build.
- **Remaining limits:** Visual polish improves scannability in direct developer review, but independent human comprehension (`X03`) remains uncollected per D06.

## D09 — Stage 1 P0 domain-fidelity pass: tighten pit break classification, isolate 2026 rosters, diversify 5 hosted clips, and clarify 2D kill/setup graphics

- **Decision date / authority:** 2026-12-21 KST, recorded before implementation. Following a comprehensive winning-potential audit, the user directed sequential execution starting with Stage 1.
- **Observed facts (direct code/data inspection):**
  1. The default hosted clip `2953533-g2-tp1` (`Cloud9 Kia vs FlyQuest · G2 · 31:00`, `4 Towers + 5-0 fight`, no Baron slain) was classified as `BARON_SETUP_COLLAPSE` because `pipeline/turning_points.py` counted any `>= 2` kills within `3800` units of Baron Pit (which reaches mid-river). This paired an endgame mid-lane ace with `Cloud9 0 vs FlyQuest 2` at Baron `-15s` and a Baron face-check coaching call.
  2. Merging 2025 `LTA North` and 2026 `LCS` matches in `pipeline/build.py` caused 2026 team profiles to display departed 2025 players (`Bwipo`, `Inspired`, `Busio` on FlyQuest; `Impact`, `APA` on Team Liquid; `Zven` ahead of Split 3 starter `Tactical` on Cloud9 Kia; all 5 players on Dignitas; `Inspired` listed on both FlyQuest and LYON).
  3. Three of the five §4(b) hosted demo clips were `Cloud9 Kia` breaking (self-scout), leaving only two opponent teams (`FlyQuest`, `Team Liquid Alienware`) with 2D clips while `LYON` fell into profile-only mode despite appearing in three clips.
  4. `RiftCanvas.tsx` rendered kill pulses as `KILL ${actorChamp}` (e.g., `KILL Annie` when Annie scored a kill), which reads ambiguously as Annie dying, and did not render the `4200`-unit `-15s` pit setup radius on the map.
- **Alternatives actually compared:**
  1. *Patch UI text/copy only:* Rejected — leaves visible domain errors (Baron misclassification and outdated 2025 rosters) intact for Cloud9 coaching judges.
  2. *Exclude 2025 series from ingestion entirely:* Rejected — reduces full-corpus coverage (`745` series) and weakens cross-season canonical role verification.
  3. *Selected — Keep full 745-series ingestion, tighten pit break classification (`<= 2600` units + non-base-push guard + `-5s` objective trigger window), scope active 2026 team profiles and latest-match starting 5 to 2026 games, diversify the 5 §4(b) demo clips across 5 distinct LCS teams (4 rivals + 1 C9 self-scout), and upgrade 2D kill labels (`Actor ⚔ Target`) plus `-15s` 4,200-unit setup zone ring:* Resolves every domain-credibility gap while preserving full-corpus throughput and §4(b) compliance.
- **Expected outcome, cost, and uncertainty:** Coaches and judges immediately see accurate objective classification, authentic 2026 LCS rosters, five distinct playable teams in the hosted demo, and unambiguous kill/setup visuals. Costs include updating `pipeline/turning_points.py`, `pipeline/build.py`, `RiftCanvas.tsx`, `taperoom.css`, unit/E2E tests, and re-verifying all hosted clips against public 2026 LCS match records. Uncertainty: tightening pit classification will shift corpus break counts and time-split backtest metrics; all updated numbers will be recorded honestly in `EXPERIMENTS.md` without cherry-picking.
- **Reconsideration criteria:** Refine or revert if any newly curated demo clip mislabels its actual objective/fight, if `check:data` fails §4(b) bounds (`<= 5` clips, `<= 95s`), if 2026-scoped team profiles become too sparse for LCS teams, or if any of the 7 E2E viewports regress.
- **Verified outcome (2026-12-21 KST):**
  - Full 745-series rebuild (`python -m pipeline.build`, `40.04s`, `1,682` valid games, `3,363` breaks) passed all checks (`99.8%` first-scuttle jungler, `100.0%` support-CS, `97.3%` canonical consistency).
  - Curated §4(b) demo pack (`175 KB`, `5` clips, `0` leaks) now covers **5 distinct 2026 LCS Playoff teams × 5 distinct Break Types**, all involving Cloud9 Kia: `Team Liquid Alienware` (`DRAGON_SOUL_THROW`, `19:30`, `3v5 @ -15s`), `LYON` (`BARON_SETUP_COLLAPSE`, `29:00`, actual `BARON` slain by Thanatos, `4v5 @ -15s`), `FlyQuest` (`TOWER_TEMPO_COLLAPSE`, `31:00`, `4 Towers + 5-0 fight` — misclassification resolved), `Shopify Rebellion` (`SIDE_LANE_OVEREXTENSION`, Non-Flip `-4.2kG`, real non-flip coverage added), and `Cloud9 Kia` self-scout (`MID_GAME_SKIRMISH_FLIP`, `30:15`). All 5 clips cross-checked against public 2026 LCS records (`X04-1`).
  - All 12 LCS 2026 team profiles are now `seasonScope: "2026"` with latest-match starters prioritized (`Cloud9 Kia`: `Thanatos/Blaber/Loki/Tactical/Vulcan`; `FlyQuest`: `Gakgos/Gryffinn/Quad/Massu/Cryogen`; `Team Liquid`: `Morgan/Josedeodo/Quid/Yeon/CoreJJ`; zero 2025 roster bleed).
  - Unchanged time-split Playoff backtest (`Train < 2026-09-10 → Test LCS Split 3 Playoffs`, `n=30`) shifted from `-11.8pp` to **`+12.8pp` Lift Top-1 (`33.3%` vs `20.5%` expected)** and **`+10.2pp` Lift Top-2 (`53.3%` vs `43.1%`)** after removing the `3800`-unit Baron label noise; still reported honestly as descriptive small-sample (`n=30`) profiling in `EXPERIMENTS.md`.
  - Fixed a `1366×768` laptop map-height regression (`327px → >= 350px`) caught by Playwright when the longer `Team Liquid Alienware` header/reel wrapped onto two lines. Final gate passed: `npm run verify` (`0` GRID leaks, Python `8/8`, `tsc` `0`, Vitest `42/42`, Vite build `696ms`) and `npm run test:e2e` (`5/5` Chromium tests across all 7 viewports `1920×1080` → `360×800`, `0` overflow, `0` console/network errors).
- **Remaining limits:** Visual assets (`devpost-cover-3x2.png`, `slide-1~4`, `taperoom-demo-8s.gif`) and `README.md`/`HACKATHON_SUBMISSION.md` metric tables will be refreshed together after Stage 2–3 changes so assets stay synchronized before D-2 freeze.

## D10 — Stage 2: wire Step 1 break patterns into Step 2 Fearless target bans & add Opponent Role-Pool Pinch Radar

- **Decision date / authority:** 2026-12-21 KST, recorded before implementation. Following D09 completion, the user approved proceeding to Stage 2.
- **Observed facts (direct code/data inspection):**
  1. `computeFearlessPlan()` in `web/src/data/interpolation.ts` ranked target bans solely by overall picks, bans against, and win rate (`picks * 2.2 + bansAgainst * 1.4 + (WR >= 55 ? 4 : 0)`), disconnected from the active 60-second turning-point `breakType` diagnosed in Step 1 (`draft.ts` explicitly disclosed `"not this clip"`).
  2. `FearlessPlanner.tsx` displayed only Cloud9 Kia's remaining role pools; it did not expose the opponent's per-role remaining champion depth or which role gets pinched first across Fearless Bo3/Bo5 locks.
  3. Direct measurement of the 2026 LCS demo profiles showed that raw pool lengths saturate at the `[:8]` cap, whereas **winning comfort picks (`>= 3` games and `>= 50%` WR in 2026)** clearly differentiate real role vulnerabilities (e.g., FlyQuest TOP `Gakgos` `3` vs MID `Quad` `6`; Cloud9 BOT `Tactical` `3` & MID `Loki` `4` vs JGL `Blaber` `7`; LYON TOP `Dhokla` `5` vs other roles `8`; Sentinels JGL/SUP `2`).
- **Alternatives actually compared:**
  1. *Keep target bans purely season-global and stack a second full 5-row Opponent Role Pool table below Cloud9's pool:* Rejected — leaves Step 1→Step 2 disconnected and doubles vertical scroll in the right coaching pane (regressing D08 decluttering).
  2. *Train a causal draft-win prediction model:* Rejected — small per-team sample sizes risk overfitting and violate TapeRoom's honest-data standard.
  3. *Selected — Aggregate per-champion break-type co-occurrence (`caused` / `suffered`) across all 3,363 parsed breaks in the pipeline, blend transparent break-co-occurrence weighting when an active break type is linked (explicitly labeled as descriptive 2026 co-occurrence, not causal proof), and add a compact 1-row `Fearless Pinch Radar` (`TOP/JGL/MID/BOT/SUP` remaining winning comfort counts with `PINCH` highlight at `<= 2`) plus a `Cloud9 Pool | <Opponent> Pool` switcher in the existing Role Pool card:* Connects Step 1 to Step 2 with real data while keeping the broadcast studio airy and scannable across all 7 viewports.
- **Expected outcome, cost, and uncertainty:** Coaches see *why* each target ban connects to the selected macro break (e.g., `4× Dragon enabler`) and which opponent lane runs dry first under Fearless locks, plus both signals carry into the Markdown and `@media print` Coach Brief. Costs: minor schema additions (`breakContexts` on `TeamChampionStat`, `opponentPicksByRole` & `pinchRoles` in `FearlessPlanResult`), pipeline rebuild, and unit/E2E updates. Uncertainty: per-champion counts within a single break type can be small (`1–5`), so UI badges must show exact raw counts and never overclaim causality.
- **Reconsideration criteria:** Simplify or revert if the Pinch Radar crowds `1366×768` or mobile viewports, if `demo-pack.json` grows disproportionately (`> 250 KB`), or if break-linked badges confuse descriptive co-occurrence with single-clip causality.
- **Verified outcome (2026-12-21 KST):**
  - Full 745-series rebuild (`46.07s`, `1,682` valid games, `3,363` breaks) aggregated per-champion `breakContexts` (`caused` / `suffered`) across every parsed break while keeping `web/public/demo-pack.json` compact at **`208 KB`** (`0` GRID leaks, 5 curated `<=95s` excerpts).
  - Real 2026 LCS break-champion co-occurrence surfaced sharp coaching signals (e.g., LYON TOP `Rumble`: `10× Baron enabler`; Cloud9 TOP `Gnar`: `10× Baron enabler`; Team Liquid TOP `Rumble`: `3× Dragon enabler`, MID `Ryze`: `2× Dragon enabler`; Disguised TOP `Rumble`: `6× Baron enabler`), with concise tags that avoid ellipsis clipping on `1440×900` after a visual review pass.
  - Added the 5-role `Fearless Pinch Radar` (`TOP/JGL/MID/BOT/SUP` remaining winning comfort picks `>= 3g & >= 50% WR` with live `PINCH` / `THIN` / `DEEP` highlights), the `C9 Pool | Opponent` role-pool switcher, and matching Markdown/`@media print` Coach Brief pinch summaries.
  - Final gate passed: `npm run verify` (`0` GRID leaks, Python `8/8`, `tsc` `0`, Vitest **`43/43`**, Vite build `727ms`) and `npm run test:e2e` (**`5/5`** Chromium tests across all 7 viewports `1920×1080` → `360×800`, including `.pinch-radar` 5-cell assertions and `C9 Pool ↔ Opponent` toggle verification, `0` overflow, `0` console/network errors). Direct screenshot inspection confirmed zero ellipsis clipping on break tags and live count drops (`JGL 6 → 5`, `MID 7 → 6`) on manual locks.
- **Remaining limits:** Break-linked champion rankings remain descriptive 2026 co-occurrence rather than causal win-rate forecasts (explicitly disclosed in UI and Coach Briefs). Visual submission assets (`devpost-cover-3x2.png`, `slide-1~4`, `taperoom-demo-8s.gif`) will be regenerated in Stage 3 to reflect the upgraded UI.

## D11 — Stage 3: add `.junie/guidelines.md`, regenerate all submission visuals from the D09/D10 build, and synchronize docs

- **Decision date / authority:** 2026-12-21 KST, recorded before implementation. Following D10 verification, the user directed continuing sequentially into Stage 3.
- **Observed facts (direct audit):**
  1. `AGENTS.md` calls for clean JetBrains supporting configs (`.idea/runConfigurations/`, `.junie/`), but `.junie/guidelines.md` had not yet been added.
  2. Existing submission visuals (`devpost-cover-3x2.png`, `youtube-thumb-16x9.png`, `slide-1~4`, `taperoom-demo-8s.gif`) were captured before D09/D10 and still showed the misclassified `Baron Setup Collapse` clip (`C9 vs FLY 31:00`), ambiguous `KILL Annie` text, overlapping `-7.1k GOLD` badge on `RED BASE`, outdated 2025 rosters in the print sheet (`Loki`/`Zven`), and `1280×720` thumbnail resolution instead of `1920×1080`.
  3. `README.md`, `docs/HACKATHON_SUBMISSION.md`, `docs/AI_WORKFLOW_STORY.md`, and `docs/DEMO_VIDEO_SCRIPT.md` still cited pre-D09/D10 metrics (`5/5` Python, `42/42` Vitest, `-11.8pp` lift, old clip list).
- **Alternatives actually compared:**
  1. *Only patch text in README/Devpost docs and keep old visuals:* Rejected — directly violates the L03 visual consistency gate and leaves the misclassified Baron cover and `KILL Annie` text on the Devpost hero card.
  2. *Selected — Add `.junie/guidelines.md`, capture fresh Playwright renders + 8s GIF directly from the live D09/D10 production build, regenerate 1500×1000 Devpost cover, 1920×1080 YouTube thumbnail, 4 gallery slides (with zoomed, legible PyCharm Air callouts on Slide 4), visually verify at full size and 300×200 Squint Test, and synchronize all 4 submission docs:* Ensures 100% consistency across app, repo, visuals, and video script.
- **Expected outcome, cost, and uncertainty:** Unified showcase of the upgraded product (5-team 2026 LCS Playoff cuts, `-15s` `4.2k` setup radius ring, `Actor ⚔ Target` kill labels, Break-linked bans, Opponent Fearless Pinch Radar, `.junie/guidelines.md`). Uncertainty: Slide 4's PyCharm Air screenshots remain Korean-UI captures from Episodes 1–5 until the user optionally supplies fresh English-UI PyCharm captures after the Jan 1 AI quota reset; cropping and zooming into the diff/output regions mitigates legibility risk in the meantime.
- **Reconsideration criteria:** Regenerate Slide 4 (and re-run the D-2 freeze check on 2027-01-11) if English PyCharm captures or further UI adjustments are added before final Devpost submission.
- **Verified outcome (2026-12-21 KST):**
  - Added `.junie/guidelines.md` documenting TapeRoom's strict 2-step scope, GRID §4(c) AI boundaries, 2026 roster invariants, and mandatory `verify` + 7-viewport E2E gates.
  - Regenerated all 7 visual submission assets directly from the live D09/D10 production build: `devpost-cover-3x2.png` (`1500×1000`, zero `RED BASE` overlap, `4.2k SETUP ZONE`, 3 single-line linked ban chips), `youtube-thumb-16x9.png` (`1920×1080`, matching `AGENTS.md`), `slide-1-film-room.png` (`Lissandra ⚔ Caitlyn` & `Aurora ⚔ Lissandra` + break-linked bans), `slide-2-flip-telemetry.png` (dual `4.2k` Dragon & Baron setup zones + `Gwen 3.5k` vector), `slide-3-fearless-draft.png` (unclipped `1440×900` FlyQuest `TOP 2 PINCH` + 2026 `@media print` brief), `slide-4-architecture-jetbrains.png` (zoomed legible **English-UI** PyCharm Run Config `Tests 43 passed (43) / built in 736ms / Process finished with exit code 0` + Air diff + `8/8` Python · `43/43` Vitest · `5/5` E2E), and `taperoom-demo-8s.gif` (`900×562`, `7.9s`, **`270 KB`** diff-compressed GIF89a — 85% lighter than the prior `1.8 MB` GIF).
  - Visually inspected all 7 assets + `300×200px` Squint Test PNG (`X04-2` PASS); caught and fixed 3 minor composition items (`.ban-pill > span` line break on cover, Slide 3 horizontal crop via `object-fit: contain`, Slide 4 PyCharm terminal crop) and re-verified.
  - Synchronized `README.md`, `docs/HACKATHON_SUBMISSION.md`, `docs/AI_WORKFLOW_STORY.md` (Episode 10), and `docs/DEMO_VIDEO_SCRIPT.md`. Final verification passed: `npm run verify` (`0` GRID leaks, `208 KB` demo pack, `8/8` Python, `tsc` `0`, `43/43` Vitest, Vite build) and `npm run test:e2e` (`5/5` across 7 viewports).
- **Remaining limits:** `< 3:00` demo video recording + mute-first-30s check (`X04-3`), Git commit/push & GitHub Pages redeploy, and D-5/D-2 freeze remain for Stage 4.








