/**
 * 점수 계산 (PRD §3.6) — 전부 순수 함수. DOM·상태에 의존하지 않는다.
 *
 *   문제 점수 = 난이도 기본점수 + floor(남은시간(초) × 10)
 *   콤보 배율 = 3연속 정답부터 (1 + 0.1 × (콤보-2)), 상한 ×2.0
 *   오답 또는 시간 초과 → 0점, 콤보 초기화
 */

import {
  COMBO_START,
  COMBO_STEP,
  COMBO_MAX_MULTIPLIER,
  TIME_BONUS_PER_SECOND,
  GRADES,
} from './constants.js';

/**
 * 남은 시간에 따른 보너스 점수.
 * @param {number} remainingSeconds 남은 시간(초). 음수는 0으로 처리.
 */
export function timeBonus(remainingSeconds) {
  const remaining = Math.max(0, remainingSeconds);
  return Math.floor(remaining * TIME_BONUS_PER_SECOND);
}

/**
 * 콤보 배율. combo 는 이번 정답을 포함한 연속 정답 횟수.
 * 1~2연속은 배율 없음(1.0), 3연속부터 0.1씩 증가하며 2.0 에서 멈춘다.
 * @returns {number} 배율 (1.0 ~ 2.0)
 */
export function comboMultiplier(combo) {
  if (combo < COMBO_START) return 1;
  const multiplier = 1 + COMBO_STEP * (combo - (COMBO_START - 1));
  return Math.min(multiplier, COMBO_MAX_MULTIPLIER);
}

/**
 * 한 문제에서 획득한 점수.
 * @param {object} params
 * @param {boolean} params.correct 정답 여부
 * @param {number} params.baseScore 난이도 기본점수
 * @param {number} params.remainingSeconds 남은 시간(초)
 * @param {number} params.combo 이번 정답을 포함한 연속 정답 횟수 (오답이면 0)
 * @returns {{ gained: number, base: number, bonus: number, multiplier: number }}
 */
export function calculateQuestionScore({ correct, baseScore, remainingSeconds, combo }) {
  if (!correct) {
    return { gained: 0, base: 0, bonus: 0, multiplier: 1 };
  }

  const bonus = timeBonus(remainingSeconds);
  const multiplier = comboMultiplier(combo);
  const gained = Math.floor((baseScore + bonus) * multiplier);

  return { gained, base: baseScore, bonus, multiplier };
}

/**
 * 정답률(%)에 따른 등급 (PRD §4.6 F-06-2)
 * 경계값은 "이상"으로 판정한다: 100→S, 80→A, 60→B, 40→C, 그 미만→D
 */
export function getGrade(accuracy) {
  const found = GRADES.find((g) => accuracy >= g.minRate);
  return found ? found.grade : 'D';
}

/** 정답 수와 전체 문제 수로부터 정답률(%) 계산 */
export function calculateAccuracy(correctCount, totalCount) {
  if (totalCount <= 0) return 0;
  return (correctCount / totalCount) * 100;
}
