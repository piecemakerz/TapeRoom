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

