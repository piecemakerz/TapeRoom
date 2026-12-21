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

---

## X03 — Optional external cold test (uncollected)

- **Status (2026-12-20 KST, D01 → D06):** No independent feedback collected. This research is optional; neither participation nor a passing result is required for UI work or submission. Keep AI and self-review separate from participant evidence.
- **원래 계획:** LoL/e스포츠 또는 개발 배경의 독립 외부인 2명 이상에게 긴 설명 없이 1문장 훅 + 2D 전술 리플레이 프로토타입을 보여주고 10초 이해 여부·불편 지점·기억에 남는 차이를 원문 기록.
- **2026-12-20 상태 갱신:** 솔로 참여 환경에서 독립 외부인 테스트 협조가 어려워 `미수집`으로 정직하게 유지한다. 본 항목을 AI 리뷰나 본인 점검으로 대체해 통과로 표기하지 않으며, 회고 시에도 독립 외부인 피드백 `0명(미수집)`으로 명시한다. 대신 외부 객관성을 보완하기 위해 X04(실제 LCS VOD 교차 대조 + 무음/Squint/시크릿 창 점검)를 신설한다.

---

## X04 — 솔로 객관화 검증: 실제 LCS 2026 VOD 교차 대조 및 1차 스크리닝 테스트 (계획)

- **관련 D ID / 설계일 / 상태:** D01, L02, L03 / 2026-12-20 KST / **계획** (목표 시점: 2026-12-27 ~ 2027-01-08)
- **성격 구분:** 독립 외부인 테스트(X03)의 대체 통과가 아니라, **외부 1차 자료(공식 LCS 방송 VOD) 대조 + 정량 스크리닝 점검**으로 기록한다.
- **검증 항목 및 판정 기준:**
  1. **실제 LCS 2026 공식 경기 VOD 3건 교차 대조:** `demo-pack.json`에 포함된 대표 Cloud9 Kia 60초 변곡점 클립 3건의 타임스탬프·오브젝트·골드 전환·전술 진단을 실제 LCS 방송 VOD와 대조해, 3건 모두 핵심 장면과 원인이 일치할 것.
  2. **`300×200px` Squint Test:** Devpost 갤러리 썸네일 축소 크기에서 텍스트를 읽지 않고도 3초 내 LoL 2D 리플레이·변곡점 정체성이 식별될 것.
  3. **무음(Mute) 30초 영상 테스트:** 데모 영상 앞 30초를 소리 없이 재생했을 때 자막과 2D 리플레이 화면만으로 2단계 가치가 전달될 것.
  4. **24시간 쿨다운 후 비로그인 시크릿 창 3-클릭 점검:** 라이브 배포 URL을 비로그인 시크릿 창에서 열어 첫 3클릭 내 막힘·지연·혼란 지점을 기록하고 수정할 것.
