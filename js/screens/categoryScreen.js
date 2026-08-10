/** S2 카테고리 선택 (PRD §4.2 F-02) */

import { navigate, goBack, SCREENS } from '../router.js';
import { CATEGORIES } from '../constants.js';
import { getBestScore } from '../storage.js';
import { formatScore, on } from '../dom.js';

export function render(container) {
  const cleanups = [];

  const screen = document.createElement('section');
  screen.className = 'screen category-screen';

  const header = document.createElement('header');
  header.className = 'screen-header';

  const backBtn = document.createElement('button');
  backBtn.className = 'btn btn-back';
  backBtn.textContent = '← 뒤로';
  cleanups.push(on(backBtn, 'click', () => goBack()));

  const title = document.createElement('h2');
  title.textContent = '카테고리 선택';

  header.append(backBtn, title);

  const grid = document.createElement('div');
  grid.className = 'card-grid';

  CATEGORIES.forEach((category) => {
    const card = document.createElement('button');
    card.className = 'card category-card';
    card.dataset.categoryId = category.id;

    const icon = document.createElement('span');
    icon.className = 'card-icon';
    icon.textContent = category.icon;

    const name = document.createElement('span');
    name.className = 'card-name';
    name.textContent = category.name;

    const desc = document.createElement('span');
    desc.className = 'card-desc';
    desc.textContent = category.desc;

    card.append(icon, name, desc);

    // F-02-2: 카테고리별 내 최고 점수
    const best = getBestScore(category.id, null);
    if (best) {
      const bestEl = document.createElement('span');
      bestEl.className = 'card-best';
      bestEl.textContent = `최고 ${formatScore(best.score)}점`;
      card.append(bestEl);
    }

    cleanups.push(
      on(card, 'click', () => navigate(SCREENS.DIFFICULTY, { categoryId: category.id }))
    );

    grid.append(card);
  });

  screen.append(header, grid);
  container.append(screen);

  return () => cleanups.forEach((off) => off());
}
