/**
 * localStorage 래퍼 (PRD §5.4)
 * 시크릿 모드·용량 초과·손상된 JSON 등 모든 실패 상황에서 앱이 죽지 않아야 한다.
 */

import { MAX_SCORE_RECORDS } from './constants.js';

export const KEYS = {
  SCORES: 'quiz.scores',
  SETTINGS: 'quiz.settings',
};

/** localStorage 사용 가능 여부 (시크릿 모드 등에서 접근 자체가 실패할 수 있음) */
function isAvailable() {
  try {
    const probe = '__quiz_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

const available = isAvailable();

/** 저장소를 못 쓰는 환경에서 세션 동안만 유지되는 대체 저장소 */
const memoryFallback = new Map();

function readRaw(key) {
  if (!available) return memoryFallback.get(key) ?? null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeRaw(key, value) {
  if (!available) {
    memoryFallback.set(key, value);
    return true;
  }
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    // QuotaExceededError 등 — 조용히 실패하되 앱은 계속 동작
    return false;
  }
}

export function getJSON(key, fallback) {
  const raw = readRaw(key);
  if (raw === null) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    // 손상된 데이터는 폐기
    return fallback;
  }
}

export function setJSON(key, value) {
  try {
    return writeRaw(key, JSON.stringify(value));
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* 점수 기록 (ScoreRecord — PRD §5.3)                                  */
/* ------------------------------------------------------------------ */

/** 저장된 모든 점수 기록 반환 */
export function getScores() {
  const scores = getJSON(KEYS.SCORES, []);
  return Array.isArray(scores) ? scores : [];
}

/**
 * 점수 기록 추가. MAX_SCORE_RECORDS 초과 시 점수 낮은 순으로 정리한다.
 *
 * 정리 과정에서 방금 추가한 기록이 잘려나갈 수 있다. 이때 화면이 "등록됨"이라고만
 * 말하면 순위표에 없는 이유를 알 수 없으므로, 살아남았는지를 함께 돌려준다.
 * (REVIEW R-06)
 *
 * @returns {{ id: string, kept: boolean }}
 */
export function addScore(record) {
  const scores = getScores();
  scores.push(record);

  if (scores.length > MAX_SCORE_RECORDS) {
    scores.sort((a, b) => b.score - a.score);
    scores.length = MAX_SCORE_RECORDS;
  }

  setJSON(KEYS.SCORES, scores);

  return {
    id: record.id,
    kept: scores.some((s) => s.id === record.id),
  };
}

/** 전체 기록 삭제 (PRD §4.7 F-07-5) */
export function clearScores() {
  setJSON(KEYS.SCORES, []);
}

/** 특정 카테고리·난이도 조합의 최고 점수. 기록이 없으면 null */
export function getBestScore(categoryId, difficultyId) {
  const matched = getScores().filter(
    (s) =>
      (categoryId == null || s.category === categoryId) &&
      (difficultyId == null || s.difficulty === difficultyId)
  );
  if (matched.length === 0) return null;
  return matched.reduce((best, s) => (s.score > best.score ? s : best));
}

/** 저장소를 실제로 쓸 수 있는지 (UI 경고 표시용) */
export function isPersistent() {
  return available;
}
