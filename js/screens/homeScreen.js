/** S1 시작 화면 (PRD §4.1 F-01) */

import { navigate, resetHistory, SCREENS } from '../router.js';
import { getBestScore, isPersistent } from '../storage.js';
import { getCategory, getDifficulty } from '../constants.js';
import { formatScore, on } from '../dom.js';

export function render(container) {
  const cleanups = [];

  const screen = document.createElement('section');
  screen.className = 'screen home-screen';

  const title = document.createElement('h1');
  title.className = 'title';
  title.textContent = '상식 퀴즈 게임';

  const subtitle = document.createElement('p');
  subtitle.className = 'subtitle';
  subtitle.textContent = '한국사 · 과학 · 지리 · 일반상식 · 사자성어';

  const startBtn = document.createElement('button');
  startBtn.className = 'btn btn-primary';
  startBtn.textContent = '게임 시작';
  cleanups.push(
    on(startBtn, 'click', () => {
      resetHistory();
      navigate(SCREENS.CATEGORY);
    })
  );

  const rankingBtn = document.createElement('button');
  rankingBtn.className = 'btn';
  rankingBtn.textContent = '순위표 보기';
  cleanups.push(on(rankingBtn, 'click', () => navigate(SCREENS.RANKING)));

  const actions = document.createElement('div');
  actions.className = 'actions';
  actions.append(startBtn, rankingBtn);

  screen.append(title, subtitle, actions);

  // F-01-3: 최고 점수 요약
  const best = getBestScore(null, null);
  if (best) {
    const summary = document.createElement('p');
    summary.className = 'best-summary';
    const category = getCategory(best.category);
    const difficulty = getDifficulty(best.difficulty);
    summary.textContent =
      `내 최고 점수 ${formatScore(best.score)}점 ` +
      `(${category?.name ?? best.category} · ${difficulty?.name ?? best.difficulty})`;
    screen.append(summary);
  }

  if (!isPersistent()) {
    const warn = document.createElement('p');
    warn.className = 'notice';
    warn.textContent = '⚠️ 이 브라우저에서는 기록이 저장되지 않습니다.';
    screen.append(warn);
  }

  container.append(screen);

  return () => cleanups.forEach((off) => off());
}
