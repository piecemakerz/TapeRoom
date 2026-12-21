# TapeRoom — 해커톤 판단과 학습 기록

## 시작 정보

- **대회 / 프로젝트 / 로컬 폴더:** Cloud9 × JetBrains: Sky's The Limit Hackathon 2026 (`https://cloud9.devpost.com/`) / **TapeRoom** / `TapeRoom/`
- **참가 부문:** **Category 2 — League of Legends: Macro Scouting & Draft Management System** + 보너스상 **Best AI-Powered Workflow Story** (\$1,000)
- **대상 사용자 / 해결할 구체적인 문제:** Cloud9 Kia LoL 코칭스태프·분석가가 40시간 이상의 VOD와 스프레드시트를 수동 탐색하는 대신, **14분 이후 중·후반 승부 변곡점(60초 창 — 드래곤·바론 셋업 90초 전 포지셔닝·골드 역전·바론 파워플레이·코어템 타이밍)**을 실제 10명 `{x, y}` 2D 전술 리플레이로 즉시 확인하고, 그 매크로 약점을 공략하는 **Fearless Draft 대응 승리 조건·밴픽 플랜**까지 연결하는 문제.
- **시작일 / 제출 마감(시간대 포함) / 결과 발표 예정일:** 2026-12-20 KST 시작 / **2027-01-13(수) 04:00 KST 마감** (`Jan 12, 2027 11:00 AM PST`) / **2027-02-09 KST 예정** (`Feb 8, 2027 PST`)
- **공식 규정 출처와 확인일:** 2026-12-14 & 2026-12-20 `cloud9.devpost.com` (Resources, Submission Specifics, Rules 요약) 및 `cloud9esports/stl-hackathon-2026-grid-starter` (`README.md`, `AGENTS.md`, `LICENSE.md` 원문 확인). *Devpost `Official Rules` 전체 조항 원문은 참가자 최종 재확인 필요.*
- **주최 측 심사 기준과 우리의 해석:**
  1. `Technological Implementation`: JetBrains 도구(WebStorm/PyCharm + **JetBrains Air** + **Junie**) 활용 깊이와 비자명한 실작동 구현
  2. `Design`: 단순 PoC가 아닌 코치가 즉시 활용할 브로드캐스트급 전술 UX
  3. `Potential Impact`: 실제 Cloud9 LoL 코칭 워크플로의 구체적 고통 해결
  4. `Quality of the Idea`: 기존 Category 2 경쟁작(`Fearless Ledger`, `Fearless Board`, `RiftAtlas`, `C9 APOGEE`)과 명확히 구분되는 독창성
  5. `Bonus (Best AI-Powered Workflow Story)`: `.idea/runConfigurations/`, `.air/`, `.junie/` 및 구체적 개발 사례 문서화(`docs/AI_WORKFLOW_STORY.md`)
- **가용 시간·예산·팀 역할 / 필수 제약 / 이번 범위에서 제외할 것:**
  - 1인 참가(AI 개발 협업), 마감까지 23일, 유료 런타임 AI API 키 비의존 기본(Zero-Key 재현), JetBrains 무료 해커톤 라이선스 활용.
  - **필수 제약:** GRID 데이터 Git 커밋·전체 재배포 절대 금지(`STL_DATA_DIR` 외부 참조; 웹 데모는 집계 + 소량 발췌 §4(b) 엄수), Riot IP/이미지 무단 복제 금지(100% 오리지널 벡터 맵·아이콘), MIT `LICENSE` 루트 포함, `< 3분` 공개 데모 영상.
  - **Out of scope:** Dual EN/KO UI catalogs, pre-14-minute jungle pathing (`Fearless Ledger`), standalone pick/ban win-rate prediction (`Fearless Board`) and exhaustive edge-case work unrelated to the core workflow.
- **이미 가진 자산과 재사용 고지 / 신규 구현 범위:** 100% 신규 구현. 공식 GRID LoL 데이터(`745`시리즈 · `1,697`유효 게임 · `Cloud9 Kia` `53`시리즈)는 외부 클론 경로로만 참조.
- **핵심 가치 가설 / 가장 위험한 가정 / 가장 먼저 확인할 반례:**
  - *핵심 가설:* 14분 이후 10명 동시 `{x, y}` 2D 전술 리플레이로 상대 팀의 반복 패배/역전 60초 변곡점을 자동 추출해 보여주고 Fearless 승리 조건과 연결하면, 기존 정적 스카우팅 표·드래프트 보드보다 코치의 의사결정 속도와 설득력이 압도적으로 높다.
  - *가장 위험한 가정:* (1) 자동 추출한 60초 변곡점이 LoL 관점의 진짜 전술적 패인이 아니라 단순 한타 결과(노이즈)만 잡을 위험, (2) GRID 라이선스 §4(b) 경계를 지키면서도 무설치 웹 데모에서 심사위원이 충분한 'Aha!'를 느낄 수 있는지.
  - *First counterexample to check:* Compare the top 10 Cloud9 Kia playoff turning points from the 1,697-game source corpus with the actual dragon, Baron, tower and item timelines.
- **제출물과 완료 증거 / 실제 성공 기준:** 공개 GitHub 저장소(MIT `LICENSE`, `.idea`/`.air`/`.junie`, `check:data` 0유출), 무설치 웹 데모(집계 + §4(b) 소량 대표 60초 클립), 3분 미만 공개 YouTube 영상, Devpost 3:2 커버·갤러리 4슬라이드, `docs/AI_WORKFLOW_STORY.md`, D-2 4종 자산 일치 동결.
- **Lessons from `Faultline` applied to TapeRoom:**
  1. **Idea selection:** Three or more alternatives compared in D01. External feedback is optional, not a prerequisite for design work or submission ([D06](DECISIONS.md#d06--remove-the-external-cold-test-prerequisite-for-taperoom)).
  2. **L02:** Zero-Input 실데이터 자동 적재 파이프라인 + **외부 타당성 있는 전/후 실증**(2026 LCS Split 3 시간순 검증, X02 예정).
  3. **L03:** 심사 1차 스크리닝(핵심 차별화·JetBrains 워크플로·1-스토리 데모)에 75% 시간 배분 + **D-5 시각 자산 스프린트 & D-2 4종 자산 일치 동결**.
- **기록 담당과 비공개 자료 보관 원칙:** 이 저장소(`TapeRoom/`)는 공개 제출용이므로 개인 메모, 자격 증명, 로컬 절대 경로, GRID 원본/파생 전체 데이터는 절대 포함하지 않는다.

## 문서 구성

- [의사결정 기록 (DECISIONS.md)](DECISIONS.md)
- [실험 및 검증 기록 (EXPERIMENTS.md)](EXPERIMENTS.md)
- [제출 동결 및 결과 회고 (RETROSPECTIVE.md)](RETROSPECTIVE.md)
