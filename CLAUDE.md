# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 현재 상태

**PROMPTS.md 4단계(전체 검토) 완료.** 1~3단계 구현이 끝났고 검토 결과가 `REVIEW.md`에 있습니다.

**다음 작업은 `REVIEW.md`의 이슈 수정입니다** — 치명 1건(R-01 순위표 중복 등록), 중대 4건, 경미 9건. 착수 전에 `REVIEW.md` §9 우선순위를 읽으세요. **R-02(모달로 타이머 무한 정지)는 기획 결정이 선행되어야** 하므로 임의로 고치지 마세요.

디자인 관련 규약:
- 색상은 **반드시 `:root` 토큰**을 쓰세요. CSS에 하드코딩된 색을 넣지 마세요 — 다크 모드는 토큰 값만 교체하는 구조라 하드코딩하면 다크에서 깨집니다.
- 라이트 모드의 의미 색(`--correct` / `--wrong` / 난이도 / 등급)은 연한 배경 위에서 4.5:1을 넘기려고 일부러 어둡게 잡았습니다. 밝게 조정하면 대비 기준이 깨집니다.
- 정보를 색으로만 전달하지 마세요 — ✅❌ 아이콘이나 텍스트를 항상 함께 씁니다.

기획 문서:

- `PRD.md` — 제품 요구사항 정의서 v1.0. 게임 규칙·점수 공식·데이터 스키마·화면 정의의 **단일 진실 공급원(single source of truth)**. 구현 관련 판단은 여기서 근거를 찾을 것.
- `PROMPTS.md` — PRD를 4단계 개발 프롬프트로 변환한 실행 계획 (1.뼈대 → 2.기능 → 3.UI → 4.검토). 각 단계의 파일 구조·완료 조건이 정의되어 있음.

새 작업을 시작하기 전에 두 문서를 모두 읽으세요. 구현이 시작되면 이 섹션과 아래 "명령어" 섹션을 실제 상태에 맞게 갱신해야 합니다.

## 기술 스택 (확정)

순수 **HTML + CSS + JavaScript (ES Modules)**. 빌드 도구·프레임워크·번들러·외부 CDN을 사용하지 않습니다.

- `index.html`을 브라우저로 직접 열면 실행되어야 함 → **오프라인 동작이 필수 제약** (PRD §7). 외부 네트워크 요청 0건.
- ES Modules를 쓰므로 `file://`에서 CORS로 막힐 수 있음. 로컬 서버가 필요하면 `python -m http.server` 등 의존성 없는 수단만 사용.
- 영속성은 `localStorage` 뿐 (키 prefix `quiz.`). 서버·DB는 v2 범위 (PRD §9.3).

## 명령어

빌드·테스트 파이프라인이 없습니다.

```bash
# 로컬 실행 — serve.bat 을 실행하거나 (python/npx 자동 탐색)
python -m http.server 8000    # → http://localhost:8000/

# 문제 은행 검증 — 데이터를 고쳤으면 반드시 실행 (실패 시 exit 1)
node tools/validate-questions.js
```

**`index.html`을 파일로 직접 열면 동작하지 않습니다.** ES Modules + `fetch('data/questions.json')` 이 `file://`에서 CORS로 차단됩니다. 반드시 로컬 서버로 여세요 (실패 시 앱이 안내 화면을 표시함).

## 아키텍처

```
index.html          #app 컨테이너 하나 (SPA)
css/style.css
serve.bat           로컬 서버 실행
js/
  main.js           진입점 — 문제 로드 → 화면 등록 → 홈
  router.js         화면 전환 (S1~S6) + 이력 스택
  state.js          GameSession 런타임 상태
  score.js          점수·콤보·등급 계산 (순수 함수, DOM 무의존)
  timer.js          취소 가능한 카운트다운 (setInterval 을 감쌈)
  storage.js        localStorage 래퍼 (실패해도 앱이 죽지 않음)
  quizData.js       문제 로드·필터·셔플
  profanity.js      닉네임 비속어 필터
  constants.js      카테고리/난이도/점수 상수 — 매직 넘버는 전부 여기
  dom.js            escapeHtml, on(), 포맷 유틸
  screens/          home, category, difficulty, quiz, result, ranking
data/questions/     history·science·geography·general·idiom.json (각 60문제)
tools/validate-questions.js
```

**문제 은행은 카테고리별 파일로 나뉘어 있습니다** (PRD는 단일 `questions.json`을 상정하지만 300문제를 한 파일에 두는 것이 비현실적이라 분리했습니다). 파일 목록은 `constants.js`의 `QUESTION_FILES`가 `CATEGORIES`에서 생성하므로, 카테고리를 추가하면 같은 이름의 JSON 파일도 만들어야 합니다. 검증기는 파일명과 각 문제의 `category` 필드가 일치하는지도 확인합니다.

**라우터의 cleanup 규약이 이 구조의 핵심입니다.** 각 화면의 `render(container, params)`는 정리 함수를 반환할 수 있고, 라우터는 다음 화면을 그리기 전에 반드시 그것을 호출합니다. 2단계 타이머와 이벤트 리스너 해제는 전부 이 규약에 얹어야 합니다 — 화면 안에서 `setInterval`을 직접 걸고 정리를 빠뜨리면 좀비 타이머가 됩니다.

핵심 흐름: `S1 시작 → S2 카테고리 → S3 난이도 → S4 풀이(10문제) → S5 결과 → S6 랭킹`.
화면 간 진입/이탈 경로는 PRD §6 표에 정의되어 있습니다.

## 반드시 지켜야 할 규칙

이 규칙들은 위반해도 조용히 동작하기 때문에 명시합니다.

1. **1 세션 = 사용자가 고른 [카테고리 1개 × 난이도 1개]에서 10문제.** 5개 카테고리를 연속으로 푸는 통합 모드가 아닙니다 (PRD §3.5, Open Question #1 참고 — 원 요구사항의 "총 40문제"와 카테고리 5개가 불일치하여 이렇게 해석함).

2. **점수 공식은 PRD §3.6을 그대로 따를 것.** 임의로 단순화하지 마세요.
   ```
   문제 점수 = 난이도 기본점수 + floor(남은시간(초) × 10)
   콤보 배율 = 3연속 정답부터 (1 + 0.1 × (콤보-2)), 상한 ×2.0
   오답·시간초과 = 0점 + 콤보 초기화
   ```
   난이도별 제한시간/기본점수: 초급 30s/100, 중급 25s/200, 고급 20s/300, 지옥 15s/500.

3. **문제를 코드에 하드코딩하지 말 것.** 반드시 `data/questions/`에서 로드하며, 스키마는 PRD §5.1을 따릅니다. 조합(카테고리×난이도)당 최소 15문제 — 10문제 출제에 랜덤성을 주기 위함.

4. **선택지는 매 판 셔플하되 정답 추적이 깨지지 않아야 함.** `quizData.shuffleChoices()`는 인덱스가 아니라 **정답 "값"으로 재탐색**해 재매핑합니다. 이 방식을 바꾸지 마세요.

5. **타이머는 `timer.js`의 `createTimer()`만 사용할 것.** 화면 안에서 `setInterval`을 직접 걸지 마세요. 각 화면의 cleanup에서 `stop()`이 호출되도록 라우터 규약에 얹어야 좀비 타이머가 생기지 않습니다.

6. **사용자 입력(닉네임)을 `innerHTML`로 렌더링하지 말 것.**

7. UI 텍스트와 코드 주석은 **한국어**로 작성합니다.

## 접근성 (PRD §7 — 선택 사항 아님)

구현 완료 상태이며, 회귀시키지 마세요.

- **키보드**: 숫자키 1~4 선택지, Enter 다음 문제, Esc 나가기. `quizScreen.js`의 `document` keydown 핸들러가 담당하며, 라우터 cleanup에서 해제됩니다(화면 재진입 시 리스너가 쌓이면 안 됨).
- Enter 처리 시 `event.target === nextBtn`이면 무시합니다 — 브라우저가 이미 버튼을 클릭하므로 중복 진행을 막는 장치입니다.
- 대비비 4.5:1 이상(흐린 텍스트·등급 색은 3:1), `:focus-visible` 표시, `prefers-reduced-motion` 존중, 터치 영역 최소 44px.

[ 퀴즈 문제 교차 검증 가이드라인 ]

1. 정답이 하나뿐인가?
- 다른 해석 가능시 조건 명시 (예: 면적 기준, 연도 기준)

2. 최상급 표현에 기준이 있는가?
- 가장 큰, 최초의 등 표현에 측정 기준 명시

3. 시간과 범위가 명확한가?
- 변할 수 있는 정보는 시점 명시
- 지리적, 분류적 범위 한정

4. 교차 검증 했는가?
- 의심스러운 정보는 2개 이상 출처 확인
- 논란 있는 내용은 주류 학설 기준