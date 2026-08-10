/**
 * 게임 세션 런타임 상태 (PRD §5.2 GameSession)
 * 점수 계산 규칙 자체는 score.js 의 순수 함수가 담당한다.
 */

import { QUESTIONS_PER_SESSION, getDifficulty } from './constants.js';
import { pickSessionQuestions } from './quizData.js';
import { calculateQuestionScore, calculateAccuracy, getGrade } from './score.js';

/** @type {object|null} 현재 진행 중인 세션. 없으면 null */
let session = null;

/** 마지막으로 완료된 세션 (결과 화면에서 사용) */
let lastResult = null;

/** 결과 화면에서 랭킹 등록 후 하이라이트할 기록 id */
let lastRecordId = null;

/**
 * 새 세션 시작 (PRD §5.2)
 * @throws {Error} 문제 수 부족 등 출제 실패 시
 */
export function startSession(categoryId, difficultyId) {
  const questions = pickSessionQuestions(categoryId, difficultyId);

  session = {
    category: categoryId,
    difficulty: difficultyId,
    questions,
    questionIds: questions.map((q) => q.id),
    currentIndex: 0,
    score: 0,
    combo: 0,
    maxCombo: 0,
    answers: [],
    startedAt: Date.now(),
  };

  return session;
}

export function getSession() {
  return session;
}

export function hasActiveSession() {
  return session !== null;
}

/** 현재 출제 중인 문제 */
export function getCurrentQuestion() {
  if (!session) return null;
  return session.questions[session.currentIndex] ?? null;
}

/** 현재 문제 번호 (1부터) */
export function getQuestionNumber() {
  return session ? session.currentIndex + 1 : 0;
}

/** 마지막 문제인지 여부 — "다음 문제" vs "결과 보기" 분기에 사용 */
export function isLastQuestion() {
  if (!session) return false;
  return session.currentIndex >= session.questions.length - 1;
}

/** 이미 이번 문제에 답했는지 (연타로 인한 중복 채점 방지) */
export function isAnsweredCurrent() {
  if (!session) return false;
  return session.answers.length > session.currentIndex;
}

/**
 * 답 제출. selectedIndex 가 null 이면 시간 초과로 처리한다.
 * @param {number|null} selectedIndex 선택한 선택지 인덱스 (0~3)
 * @param {number} remainingSeconds 제출 시점의 남은 시간(초)
 * @returns {object} 채점 결과
 */
export function submitAnswer(selectedIndex, remainingSeconds) {
  if (!session) throw new Error('진행 중인 세션이 없습니다.');
  if (isAnsweredCurrent()) {
    // 중복 제출 — 이미 기록된 결과를 그대로 돌려준다.
    return session.answers[session.currentIndex];
  }

  const question = getCurrentQuestion();
  const difficulty = getDifficulty(session.difficulty);
  const timedOut = selectedIndex === null;
  const correct = !timedOut && selectedIndex === question.answerIndex;

  if (correct) {
    session.combo += 1;
    session.maxCombo = Math.max(session.maxCombo, session.combo);
  } else {
    session.combo = 0;
  }

  const { gained, bonus, multiplier } = calculateQuestionScore({
    correct,
    baseScore: difficulty.baseScore,
    remainingSeconds,
    combo: session.combo,
  });

  session.score += gained;

  const record = {
    questionId: question.id,
    selected: selectedIndex,
    correct,
    correctIndex: question.answerIndex,
    timedOut,
    timeSpent: Math.max(0, difficulty.timeLimit - Math.max(0, remainingSeconds)),
    remainingSeconds: Math.max(0, remainingSeconds),
    gained,
    bonus,
    multiplier,
    combo: session.combo,
    explanation: question.explanation,
  };

  session.answers.push(record);
  return record;
}

/**
 * 다음 문제로 이동.
 * @returns {boolean} 이동 성공 여부 (마지막 문제였으면 false)
 */
export function nextQuestion() {
  if (!session) return false;
  if (isLastQuestion()) return false;
  session.currentIndex += 1;
  return true;
}

/**
 * 세션 종료 및 결과 집계. 이후 세션은 초기화된다.
 * @returns {object} 결과 요약
 */
export function finishSession() {
  if (!session) throw new Error('진행 중인 세션이 없습니다.');

  const correctCount = session.answers.filter((a) => a.correct).length;
  const totalTime = (Date.now() - session.startedAt) / 1000;
  const accuracy = calculateAccuracy(correctCount, QUESTIONS_PER_SESSION);

  lastResult = {
    // 결과마다 고유 id — 순위표 중복 등록을 막는 기준 (REVIEW R-01)
    resultId: createResultId(),
    category: session.category,
    difficulty: session.difficulty,
    score: session.score,
    correctCount,
    totalCount: QUESTIONS_PER_SESSION,
    accuracy,
    grade: getGrade(accuracy),
    maxCombo: session.maxCombo,
    totalTime,
    answers: session.answers,
    questions: session.questions,
  };

  session = null;
  lastRecordId = null;
  return lastResult;
}

/** 진행 중인 세션 폐기 (중도 이탈 — PRD §4.4 F-04-6) */
export function abortSession() {
  session = null;
}

export function getLastResult() {
  return lastResult;
}

export function setLastRecordId(id) {
  lastRecordId = id;
}

export function getLastRecordId() {
  return lastRecordId;
}

/* ------------------------------------------------------------------ */
/* 순위표 중복 등록 방지 (REVIEW R-01)                                  */
/*                                                                      */
/* 순위표에서 "뒤로"를 누르면 결과 화면으로 되돌아올 수 있다.            */
/* 그때 등록 폼이 초기 상태로 다시 그려지면 같은 판을 몇 번이든          */
/* 등록할 수 있으므로, 결과 단위로 등록 여부를 기억한다.                 */
/* ------------------------------------------------------------------ */

/** @type {Map<string, {recordId: string, nickname: string, ranked: boolean}>} */
const registeredResults = new Map();

let resultCounter = 0;

function createResultId() {
  resultCounter += 1;
  return `result-${Date.now()}-${resultCounter}`;
}

/** 결과를 순위표에 등록했음을 기록한다. */
export function markResultRegistered(resultId, info) {
  if (!resultId) return;
  registeredResults.set(resultId, info);
}

/** 이미 등록한 결과인지. 등록했다면 등록 정보를, 아니면 null 을 돌려준다. */
export function getResultRegistration(resultId) {
  if (!resultId) return null;
  return registeredResults.get(resultId) ?? null;
}
