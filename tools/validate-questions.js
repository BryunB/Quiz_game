#!/usr/bin/env node
/**
 * 문제 은행 검증 스크립트 (PRD §4.8 F-08-4)
 *
 *   node tools/validate-questions.js
 *
 * 문제가 하나라도 있으면 구체적인 위치와 원인을 출력하고 exit code 1 로 종료한다.
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data', 'questions');

const CATEGORIES = ['history', 'science', 'geography', 'general', 'idiom'];
const DIFFICULTIES = ['easy', 'normal', 'hard', 'hell'];
const CHOICE_COUNT = 4;
const MIN_PER_COMBO = 15;

const REQUIRED_FIELDS = ['id', 'category', 'difficulty', 'question', 'choices', 'answerIndex', 'explanation'];

const errors = [];
const warnings = [];

const fail = (where, message) => errors.push(`${where}: ${message}`);
const warn = (where, message) => warnings.push(`${where}: ${message}`);

/* ------------------------------------------------------------------ */
/* 1. 파일 로드                                                        */
/* ------------------------------------------------------------------ */

const questions = [];

for (const category of CATEGORIES) {
  const file = path.join(DATA_DIR, `${category}.json`);
  const rel = path.relative(ROOT, file);

  if (!fs.existsSync(file)) {
    fail(rel, '파일이 없습니다.');
    continue;
  }

  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    fail(rel, `JSON 파싱 실패 — ${error.message}`);
    continue;
  }

  if (!Array.isArray(parsed)) {
    fail(rel, '최상위 값이 배열이 아닙니다.');
    continue;
  }

  parsed.forEach((q, index) => {
    questions.push({ question: q, file: rel, index });
  });
}

/* ------------------------------------------------------------------ */
/* 2. 문제별 검사                                                      */
/* ------------------------------------------------------------------ */

const seenIds = new Map();
const seenTexts = new Map();

for (const { question: q, file, index } of questions) {
  const where = `${file}[${index}]${q && q.id ? ` (${q.id})` : ''}`;

  if (typeof q !== 'object' || q === null) {
    fail(where, '객체가 아닙니다.');
    continue;
  }

  for (const field of REQUIRED_FIELDS) {
    if (q[field] === undefined || q[field] === null || q[field] === '') {
      fail(where, `필수 필드 누락: ${field}`);
    }
  }

  if (typeof q.id === 'string') {
    if (seenIds.has(q.id)) {
      fail(where, `id 중복 — ${seenIds.get(q.id)} 와 같습니다.`);
    } else {
      seenIds.set(q.id, where);
    }
  }

  if (!CATEGORIES.includes(q.category)) {
    fail(where, `알 수 없는 category: ${q.category}`);
  }

  // 파일명과 category 필드가 어긋나면 필터링이 조용히 실패한다.
  const expectedCategory = path.basename(file, '.json');
  if (q.category && q.category !== expectedCategory) {
    fail(where, `category(${q.category})가 파일명(${expectedCategory})과 다릅니다.`);
  }

  if (!DIFFICULTIES.includes(q.difficulty)) {
    fail(where, `알 수 없는 difficulty: ${q.difficulty}`);
  }

  if (typeof q.question === 'string') {
    const key = q.question.replace(/\s+/g, '');
    if (seenTexts.has(key)) {
      fail(where, `문제 텍스트 중복 — ${seenTexts.get(key)} 와 같습니다.`);
    } else {
      seenTexts.set(key, where);
    }
  }

  if (!Array.isArray(q.choices)) {
    fail(where, 'choices 가 배열이 아닙니다.');
  } else {
    if (q.choices.length !== CHOICE_COUNT) {
      fail(where, `선택지가 ${q.choices.length}개입니다. (${CHOICE_COUNT}개여야 함)`);
    }
    if (q.choices.some((c) => typeof c !== 'string' || c.trim() === '')) {
      fail(where, '비어 있는 선택지가 있습니다.');
    }
    const unique = new Set(q.choices.map((c) => String(c).trim()));
    if (unique.size !== q.choices.length) {
      fail(where, '선택지에 중복이 있습니다.');
    }
  }

  if (!Number.isInteger(q.answerIndex)) {
    fail(where, `answerIndex 가 정수가 아닙니다: ${q.answerIndex}`);
  } else if (q.answerIndex < 0 || q.answerIndex >= CHOICE_COUNT) {
    fail(where, `answerIndex 범위 초과: ${q.answerIndex} (0~${CHOICE_COUNT - 1})`);
  }

  if (typeof q.explanation === 'string' && q.explanation.trim().length < 5) {
    warn(where, '해설이 지나치게 짧습니다.');
  }

  if (q.tags !== undefined && !Array.isArray(q.tags)) {
    fail(where, 'tags 는 배열이어야 합니다.');
  }
}

/* ------------------------------------------------------------------ */
/* 3. 조합별 문제 수                                                   */
/* ------------------------------------------------------------------ */

const counts = new Map();
for (const { question: q } of questions) {
  const key = `${q.category}/${q.difficulty}`;
  counts.set(key, (counts.get(key) ?? 0) + 1);
}

for (const category of CATEGORIES) {
  for (const difficulty of DIFFICULTIES) {
    const key = `${category}/${difficulty}`;
    const count = counts.get(key) ?? 0;
    if (count < MIN_PER_COMBO) {
      fail(key, `문제 ${count}개 — 최소 ${MIN_PER_COMBO}개가 필요합니다.`);
    }
  }
}

/* ------------------------------------------------------------------ */
/* 4. 정답 인덱스 분포 (편향 경고)                                     */
/* ------------------------------------------------------------------ */

const answerDistribution = [0, 0, 0, 0];
for (const { question: q } of questions) {
  if (Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex < CHOICE_COUNT) {
    answerDistribution[q.answerIndex] += 1;
  }
}

const total = questions.length;
const expected = total / CHOICE_COUNT;
answerDistribution.forEach((count, index) => {
  // 출제 시 선택지를 셔플하므로 치명적이지는 않으나, 데이터 품질 지표로 경고한다.
  if (total > 0 && Math.abs(count - expected) > expected * 0.5) {
    warn('정답 분포', `${index}번 정답이 ${count}개 (기대 ${expected.toFixed(1)}개)로 치우쳐 있습니다.`);
  }
});

/* ------------------------------------------------------------------ */
/* 5. 결과 출력                                                        */
/* ------------------------------------------------------------------ */

console.log('문제 은행 검증 결과');
console.log('─'.repeat(60));
console.log(`총 문항: ${total}개`);
console.log(`정답 인덱스 분포: ①${answerDistribution[0]} ②${answerDistribution[1]} ③${answerDistribution[2]} ④${answerDistribution[3]}`);
console.log('');
console.log('조합별 문항 수');

const header = ['카테고리'.padEnd(10), ...DIFFICULTIES.map((d) => d.padStart(7))].join('');
console.log(header);
for (const category of CATEGORIES) {
  const row = [category.padEnd(10)];
  for (const difficulty of DIFFICULTIES) {
    row.push(String(counts.get(`${category}/${difficulty}`) ?? 0).padStart(7));
  }
  console.log(row.join(''));
}

if (warnings.length > 0) {
  console.log('');
  console.log(`경고 ${warnings.length}건`);
  warnings.forEach((w) => console.log(`  ⚠️  ${w}`));
}

console.log('');
if (errors.length === 0) {
  console.log('✅ 검증 통과 — 오류 없음');
  process.exit(0);
}

console.log(`❌ 오류 ${errors.length}건`);
errors.forEach((e) => console.log(`  - ${e}`));
process.exit(1);
