/** S3 난이도 선택 (PRD §4.3 F-03) */

import { navigate, goBack, SCREENS } from '../router.js';
import { DIFFICULTIES, getCategory } from '../constants.js';
import { countQuestions, isPlayable } from '../quizData.js';
import { QUESTIONS_PER_SESSION } from '../constants.js';
import { getBestScore } from '../storage.js';
import { formatScore, on } from '../dom.js';

export function render(container, { categoryId }) {
  const cleanups = [];
  const category = getCategory(categoryId);

  const screen = document.createElement('section');
  screen.className = 'screen difficulty-screen';

  const header = document.createElement('header');
  header.className = 'screen-header';

  const backBtn = document.createElement('button');
  backBtn.className = 'btn btn-back';
  backBtn.textContent = '← 뒤로';
  cleanups.push(on(backBtn, 'click', () => goBack()));

  const title = document.createElement('h2');
  title.textContent = `${category?.name ?? categoryId} · 난이도 선택`;

  header.append(backBtn, title);

  const grid = document.createElement('div');
  grid.className = 'card-grid';

  DIFFICULTIES.forEach((difficulty) => {
    const card = document.createElement('button');
    card.className = `card difficulty-card difficulty-${difficulty.id}`;

    const name = document.createElement('span');
    name.className = 'card-name';
    name.textContent = difficulty.name;

    const desc = document.createElement('span');
    desc.className = 'card-desc';
    desc.textContent = difficulty.desc;

    // F-03-1: 제한시간·배점 안내
    const meta = document.createElement('span');
    meta.className = 'card-meta';
    meta.textContent = `제한 ${difficulty.timeLimit}초 · 기본 ${difficulty.baseScore}점`;

    card.append(name, desc, meta);

    const best = getBestScore(categoryId, difficulty.id);
    if (best) {
      const bestEl = document.createElement('span');
      bestEl.className = 'card-best';
      bestEl.textContent = `최고 ${formatScore(best.score)}점`;
      card.append(bestEl);
    }

    // 문제가 부족한 조합은 미리 비활성화 (조용한 실패 방지)
    const available = countQuestions(categoryId, difficulty.id);
    if (!isPlayable(categoryId, difficulty.id)) {
      card.disabled = true;
      card.classList.add('is-disabled');
      const warn = document.createElement('span');
      warn.className = 'card-warn';
      warn.textContent = `문제 준비 중 (${available}/${QUESTIONS_PER_SESSION})`;
      card.append(warn);
    } else {
      cleanups.push(
        on(card, 'click', () =>
          navigate(SCREENS.QUIZ, { categoryId, difficultyId: difficulty.id })
        )
      );
    }

    grid.append(card);
  });

  screen.append(header, grid);
  container.append(screen);

  return () => cleanups.forEach((off) => off());
}
