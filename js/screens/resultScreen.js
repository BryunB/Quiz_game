/** S5 결과 화면 (PRD §4.6 F-06) */

import { navigate, resetHistory, SCREENS } from '../router.js';
import {
  CHOICE_LABELS,
  NICKNAME_MAX_LENGTH,
  getCategory,
  getDifficulty,
} from '../constants.js';
import { addScore } from '../storage.js';
import { containsProfanity } from '../profanity.js';
import * as state from '../state.js';
import { countUp, formatDuration, formatScore, on } from '../dom.js';

/** 이미 등록한 결과에 보여줄 안내 (등록 폼을 대신한다) */
function createRegisteredNotice(registration, result, cleanups) {
  const box = document.createElement('div');
  box.className = 'nickname-form';

  const message = document.createElement('p');
  message.className = registration.ranked ? 'form-message is-success' : 'form-message';
  message.textContent = registration.ranked
    ? `✅ '${registration.nickname}' 이름으로 이미 등록했습니다.`
    : `'${registration.nickname}' 이름으로 등록했지만 순위권(상위 200건)에 들지 못했습니다.`;

  const rankingBtn = document.createElement('button');
  rankingBtn.type = 'button';
  rankingBtn.className = 'btn';
  rankingBtn.textContent = '순위표 보기';
  cleanups.push(
    on(rankingBtn, 'click', () =>
      navigate(SCREENS.RANKING, {
        categoryId: result.category,
        difficultyId: result.difficulty,
      })
    )
  );

  box.append(message, rankingBtn);
  return box;
}

function createId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `r-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function render(container, params) {
  const cleanups = [];
  const result = params.result ?? state.getLastResult();

  const screen = document.createElement('section');
  screen.className = 'screen result-screen';

  if (!result) {
    const empty = document.createElement('p');
    empty.textContent = '표시할 결과가 없습니다.';
    const homeBtn = document.createElement('button');
    homeBtn.className = 'btn btn-primary';
    homeBtn.textContent = '홈으로';
    cleanups.push(on(homeBtn, 'click', () => navigate(SCREENS.HOME, {}, { replace: true })));
    screen.append(empty, homeBtn);
    container.append(screen);
    return () => cleanups.forEach((off) => off());
  }

  const category = getCategory(result.category);
  const difficulty = getDifficulty(result.difficulty);

  const title = document.createElement('h2');
  title.textContent = '결과';

  const badge = document.createElement('p');
  badge.className = 'badge';
  badge.textContent = `${category?.name ?? result.category} · ${difficulty?.name ?? result.difficulty}`;

  // F-06-2: 등급을 히어로 요소로 표시
  const hero = document.createElement('div');
  hero.className = 'result-hero';

  const gradeEl = document.createElement('p');
  gradeEl.className = `result-grade grade-${result.grade}`;
  gradeEl.textContent = result.grade;
  gradeEl.setAttribute('aria-label', `등급 ${result.grade}`);

  const scoreEl = document.createElement('p');
  scoreEl.className = 'result-score';
  scoreEl.textContent = `${formatScore(result.score)}점`;

  hero.append(gradeEl, scoreEl);
  cleanups.push(countUp(scoreEl, result.score));

  const stats = document.createElement('ul');
  stats.className = 'result-stats';
  [
    ['정답', `${result.correctCount} / ${result.totalCount}`],
    ['정답률', `${Math.round(result.accuracy)}%`],
    ['최대 콤보', `${result.maxCombo}`],
    ['소요 시간', formatDuration(result.totalTime)],
  ].forEach(([label, value]) => {
    const li = document.createElement('li');
    const k = document.createElement('span');
    k.textContent = label;
    const v = document.createElement('strong');
    v.textContent = value;
    li.append(k, v);
    stats.append(li);
  });

  screen.append(title, badge, hero, stats);

  /* ---------- 오답 노트 (F-06-3) ---------- */
  const wrongAnswers = result.answers
    .map((answer, index) => ({ answer, question: result.questions[index] }))
    .filter(({ answer }) => !answer.correct);

  const reviewTitle = document.createElement('h3');
  reviewTitle.className = 'section-title';
  reviewTitle.textContent = `오답 노트 (${wrongAnswers.length}문제)`;
  screen.append(reviewTitle);

  if (wrongAnswers.length === 0) {
    const perfect = document.createElement('p');
    perfect.className = 'perfect';
    perfect.textContent = '🎉 전부 맞혔습니다!';
    screen.append(perfect);
  } else {
    const list = document.createElement('ul');
    list.className = 'review-list';

    wrongAnswers.forEach(({ answer, question }, index) => {
      const li = document.createElement('li');

      // 접기/펼치기 카드 — 첫 항목만 펼쳐 둔다.
      const details = document.createElement('details');
      details.className = 'review-item';
      if (index === 0) details.open = true;

      const summary = document.createElement('summary');
      summary.className = 'review-question';
      summary.textContent = question.question;

      const body = document.createElement('div');
      body.className = 'review-body';

      const mine = document.createElement('p');
      mine.className = 'review-mine';
      mine.textContent =
        answer.selected === null
          ? '❌ 내 답: 시간 초과'
          : `❌ 내 답: ${CHOICE_LABELS[answer.selected]} ${question.choices[answer.selected]}`;

      const correct = document.createElement('p');
      correct.className = 'review-correct';
      correct.textContent = `✅ 정답: ${CHOICE_LABELS[answer.correctIndex]} ${question.choices[answer.correctIndex]}`;

      const explanation = document.createElement('p');
      explanation.className = 'review-explanation';
      explanation.textContent = question.explanation ?? '';

      body.append(mine, correct, explanation);
      details.append(summary, body);
      li.append(details);
      list.append(li);
    });

    screen.append(list);
  }

  /* ---------- 랭킹 등록 (F-06-4) ---------- */
  // 순위표에서 "뒤로"로 이 화면에 되돌아올 수 있으므로,
  // 이미 등록한 결과라면 폼 대신 등록 완료 안내를 보여준다. (REVIEW R-01)
  const registration = state.getResultRegistration(result.resultId);

  if (registration) {
    screen.append(createRegisteredNotice(registration, result, cleanups));
  } else {
    const form = document.createElement('form');
    form.className = 'nickname-form';

    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = NICKNAME_MAX_LENGTH;
    input.placeholder = '닉네임 입력';
    input.setAttribute('aria-label', '닉네임');

    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.className = 'btn btn-primary';
    submitBtn.textContent = '랭킹 등록';

    const formMessage = document.createElement('p');
    formMessage.className = 'form-message';

    form.append(input, submitBtn, formMessage);
    screen.append(form);

    cleanups.push(
      on(form, 'submit', (event) => {
        event.preventDefault();

        // 재진입·연타 어느 경로로든 두 번 등록되지 않도록 여기서도 확인한다.
        if (state.getResultRegistration(result.resultId)) return;

        const nickname = input.value.trim();

        if (nickname.length === 0) {
          formMessage.textContent = '닉네임을 입력해 주세요.';
          return;
        }
        if (nickname.length > NICKNAME_MAX_LENGTH) {
          formMessage.textContent = `닉네임은 ${NICKNAME_MAX_LENGTH}자 이하로 입력해 주세요.`;
          return;
        }
        if (containsProfanity(nickname)) {
          formMessage.textContent = '사용할 수 없는 닉네임입니다.';
          return;
        }

        submitBtn.disabled = true;

        const record = {
          id: createId(),
          nickname,
          category: result.category,
          difficulty: result.difficulty,
          score: result.score,
          correctCount: result.correctCount,
          totalTime: Number(result.totalTime.toFixed(1)),
          playedAt: new Date().toISOString(),
        };

        // 상한 초과로 잘려나갔는지까지 받아 안내에 반영한다. (REVIEW R-06)
        const { kept } = addScore(record);
        state.setLastRecordId(kept ? record.id : null);
        state.markResultRegistered(result.resultId, {
          recordId: record.id,
          nickname,
          ranked: kept,
        });

        navigate(
          SCREENS.RANKING,
          { categoryId: result.category, difficultyId: result.difficulty },
          { replace: false }
        );
      })
    );
  }

  /* ---------- 다시 하기 / 다른 카테고리 (F-06-5) ---------- */
  const actions = document.createElement('div');
  actions.className = 'actions';

  const retryBtn = document.createElement('button');
  retryBtn.className = 'btn';
  retryBtn.textContent = '다시 하기';
  cleanups.push(
    on(retryBtn, 'click', () =>
      navigate(
        SCREENS.QUIZ,
        { categoryId: result.category, difficultyId: result.difficulty },
        { replace: true }
      )
    )
  );

  const otherBtn = document.createElement('button');
  otherBtn.className = 'btn';
  otherBtn.textContent = '다른 카테고리';
  cleanups.push(
    on(otherBtn, 'click', () => {
      resetHistory();
      navigate(SCREENS.CATEGORY, {}, { replace: true });
    })
  );

  const homeBtn = document.createElement('button');
  homeBtn.className = 'btn';
  homeBtn.textContent = '홈으로';
  cleanups.push(
    on(homeBtn, 'click', () => {
      resetHistory();
      navigate(SCREENS.HOME, {}, { replace: true });
    })
  );

  actions.append(retryBtn, otherBtn, homeBtn);
  screen.append(actions);

  container.append(screen);

  return () => cleanups.forEach((off) => off());
}
