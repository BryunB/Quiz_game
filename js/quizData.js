/**
 * 문제 은행 로드 · 필터 · 셔플 (PRD §5.1, §3.5)
 * 문제는 절대 코드에 하드코딩하지 않고 data/questions.json 에서만 읽는다.
 */

import { QUESTIONS_PER_SESSION, QUESTION_FILES } from './constants.js';

/** @type {Array|null} 로드된 전체 문제 캐시 */
let questionBank = null;

/** 파일 하나를 읽어 문제 배열로 반환 */
async function loadFile(fileName) {
  const url = new URL(`../data/questions/${fileName}`, import.meta.url);

  let res;
  try {
    res = await fetch(url);
  } catch {
    // file:// 프로토콜에서 ES Module + fetch 는 CORS 로 차단된다.
    throw new Error(
      '문제 데이터를 불러오지 못했습니다.\n' +
        'index.html 을 직접 열지 말고 로컬 서버로 실행해 주세요.\n' +
        '(프로젝트 폴더에서 serve.bat 실행 또는 python -m http.server 8000)'
    );
  }

  if (!res.ok) {
    throw new Error(`문제 데이터를 불러오지 못했습니다. (${fileName}, HTTP ${res.status})`);
  }

  let data;
  try {
    data = await res.json();
  } catch {
    throw new Error(`문제 데이터(${fileName})의 형식이 올바르지 않습니다.`);
  }

  if (!Array.isArray(data)) {
    throw new Error(`문제 데이터(${fileName})는 배열이어야 합니다.`);
  }

  return data;
}

/**
 * 문제 은행을 한 번만 로드한다. (카테고리별 파일을 병렬로 읽어 합침)
 * @throws {Error} 로드 실패 시 사용자에게 보여줄 메시지를 담은 에러
 */
export async function loadQuestions() {
  if (questionBank) return questionBank;

  const files = await Promise.all(QUESTION_FILES.map(loadFile));
  questionBank = files.flat();

  if (questionBank.length === 0) {
    throw new Error('문제 데이터가 비어 있습니다.');
  }

  return questionBank;
}

/** 로드된 문제 은행 (loadQuestions 이후에만 유효) */
export function getAllQuestions() {
  return questionBank ?? [];
}

/** 특정 카테고리 × 난이도 조합의 문제 목록 */
export function filterQuestions(categoryId, difficultyId) {
  return getAllQuestions().filter(
    (q) => q.category === categoryId && q.difficulty === difficultyId
  );
}

/** 해당 조합에 사용 가능한 문제 수 */
export function countQuestions(categoryId, difficultyId) {
  return filterQuestions(categoryId, difficultyId).length;
}

/** Fisher-Yates 셔플 (원본 배열을 변경하지 않음) */
export function shuffle(array) {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * 선택지를 셔플하고, 셔플된 배열 기준의 정답 인덱스를 다시 계산한다.
 * ⚠️ 이 프로젝트에서 가장 버그가 나기 쉬운 지점 — 정답 "값"을 기준으로 재탐색한다.
 * @returns {{ choices: string[], answerIndex: number }}
 */
export function shuffleChoices(question) {
  const correctValue = question.choices[question.answerIndex];
  const choices = shuffle(question.choices);
  return {
    choices,
    answerIndex: choices.indexOf(correctValue),
  };
}

/**
 * 한 세션에 출제할 문제를 뽑는다. 중복 없이 무작위 추출하며,
 * 각 문제의 선택지도 셔플하여 정답 인덱스를 재매핑한다. (PRD §3.5)
 * @returns {Array} 출제용 문제 배열 (원본 문제 + 셔플된 choices/answerIndex)
 * @throws {Error} 문제 수가 부족하면 안내 메시지를 담은 에러
 */
export function pickSessionQuestions(categoryId, difficultyId) {
  const pool = filterQuestions(categoryId, difficultyId);

  if (pool.length < QUESTIONS_PER_SESSION) {
    throw new Error(
      `이 조합에는 아직 문제가 부족합니다. ` +
        `(필요 ${QUESTIONS_PER_SESSION}문제 / 현재 ${pool.length}문제)`
    );
  }

  return shuffle(pool)
    .slice(0, QUESTIONS_PER_SESSION)
    .map((q) => {
      const { choices, answerIndex } = shuffleChoices(q);
      return { ...q, choices, answerIndex };
    });
}

/** 해당 조합을 지금 플레이할 수 있는지 */
export function isPlayable(categoryId, difficultyId) {
  return countQuestions(categoryId, difficultyId) >= QUESTIONS_PER_SESSION;
}
