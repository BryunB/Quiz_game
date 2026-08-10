/**
 * 게임 전역 상수 정의 (PRD §3.2 카테고리, §3.3 난이도)
 * 매직 넘버는 반드시 이 파일에만 존재해야 한다.
 */

/** 카테고리 5종 (PRD §3.2) */
export const CATEGORIES = [
  { id: 'history',   name: '한국사',   icon: '🏯', desc: '고조선~근현대사' },
  { id: 'science',   name: '과학',     icon: '🔬', desc: '물리·화학·생물·지구과학' },
  { id: 'geography', name: '지리',     icon: '🗺️', desc: '국내/세계 지리, 수도, 지형' },
  { id: 'general',   name: '일반상식', icon: '💡', desc: '시사, 문화, 스포츠, 생활' },
  { id: 'idiom',     name: '사자성어', icon: '📜', desc: '뜻풀이, 유래, 용례' },
];

/** 난이도 4종 (PRD §3.3) — timeLimit: 초, baseScore: 문제당 기본점수 */
export const DIFFICULTIES = [
  { id: 'easy',   name: '초급', timeLimit: 30, baseScore: 100, desc: '상식 수준' },
  { id: 'normal', name: '중급', timeLimit: 25, baseScore: 200, desc: '고등학교 교과 수준' },
  { id: 'hard',   name: '고급', timeLimit: 20, baseScore: 300, desc: '심화·세부 지식' },
  { id: 'hell',   name: '지옥', timeLimit: 15, baseScore: 500, desc: '전문가 수준' },
];

/** 1 세션당 출제 문제 수 (PRD §3.5) */
export const QUESTIONS_PER_SESSION = 10;

/** 선택지 개수 (4지 선다) */
export const CHOICE_COUNT = 4;

/** 콤보 관련 (PRD §3.6) — 3연속 정답부터 배율 적용, 상한 2.0배 */
export const COMBO_START = 3;
export const COMBO_STEP = 0.1;
export const COMBO_MAX_MULTIPLIER = 2.0;

/** 시간 보너스 계수: floor(남은시간 × TIME_BONUS_PER_SECOND) */
export const TIME_BONUS_PER_SECOND = 10;

/** 등급 경계 (PRD §4.6 F-06-2) — 정답률(%) 이상이면 해당 등급 */
export const GRADES = [
  { grade: 'S', minRate: 100 },
  { grade: 'A', minRate: 80 },
  { grade: 'B', minRate: 60 },
  { grade: 'C', minRate: 40 },
  { grade: 'D', minRate: 0 },
];

/** 랭킹 최대 보관 건수 (PRD §5.4) */
export const MAX_SCORE_RECORDS = 200;

/** 순위표 노출 상위 개수 (PRD §4.7 F-07-1) */
export const RANKING_TOP_N = 10;

/** 닉네임 최대 길이 (PRD §4.6 F-06-4) */
export const NICKNAME_MAX_LENGTH = 12;

/** 선택지 번호 표기 */
export const CHOICE_LABELS = ['①', '②', '③', '④'];

/** 남은 시간이 이 값 이하이면 경고 표시 (PRD §4.4 F-04-3) */
export const TIMER_WARNING_SECONDS = 5;

/** 조합(카테고리×난이도)당 확보해야 하는 최소 문제 수 (PRD §4.8 F-08-2) */
export const MIN_QUESTIONS_PER_COMBO = 15;

/** 문제 은행 파일 목록 — 카테고리별로 분리 관리한다 */
export const QUESTION_FILES = CATEGORIES.map((c) => `${c.id}.json`);

export function getCategory(id) {
  return CATEGORIES.find((c) => c.id === id) ?? null;
}

export function getDifficulty(id) {
  return DIFFICULTIES.find((d) => d.id === id) ?? null;
}
