/** S6 순위표 (PRD §4.7 F-07) */

import { navigate, goBack, SCREENS } from '../router.js';
import { CATEGORIES, DIFFICULTIES, RANKING_TOP_N } from '../constants.js';
import { getScores, clearScores } from '../storage.js';
import * as state from '../state.js';
import { formatScore, on } from '../dom.js';

export function render(container, params = {}) {
  const cleanups = [];

  let selectedCategory = params.categoryId ?? CATEGORIES[0].id;
  let selectedDifficulty = params.difficultyId ?? DIFFICULTIES[0].id;

  const screen = document.createElement('section');
  screen.className = 'screen ranking-screen';

  const header = document.createElement('header');
  header.className = 'screen-header';

  const backBtn = document.createElement('button');
  backBtn.className = 'btn btn-back';
  backBtn.textContent = '← 뒤로';
  cleanups.push(on(backBtn, 'click', () => goBack()));

  const title = document.createElement('h2');
  title.textContent = '순위표';
  header.append(backBtn, title);

  /* ---------- 탭 (F-07-2) ---------- */
  const categoryTabs = createTabs(CATEGORIES, () => selectedCategory, (id) => {
    selectedCategory = id;
    renderTable();
    syncTabs();
  }, cleanups);

  const difficultyTabs = createTabs(DIFFICULTIES, () => selectedDifficulty, (id) => {
    selectedDifficulty = id;
    renderTable();
    syncTabs();
  }, cleanups);

  const tableWrap = document.createElement('div');
  tableWrap.className = 'ranking-table-wrap';

  screen.append(header, categoryTabs.element, difficultyTabs.element, tableWrap);

  /* ---------- 기록 초기화 (F-07-5) ---------- */
  const dangerZone = document.createElement('div');
  dangerZone.className = 'danger-zone';

  const clearBtn = document.createElement('button');
  clearBtn.className = 'btn btn-danger';
  clearBtn.textContent = '기록 초기화';

  const confirmRow = document.createElement('div');
  confirmRow.className = 'confirm-row hidden';
  const confirmText = document.createElement('span');
  confirmText.textContent = '모든 기록을 삭제할까요?';
  const yesBtn = document.createElement('button');
  yesBtn.className = 'btn btn-danger';
  yesBtn.textContent = '삭제';
  const noBtn = document.createElement('button');
  noBtn.className = 'btn';
  noBtn.textContent = '취소';
  confirmRow.append(confirmText, yesBtn, noBtn);

  cleanups.push(
    on(clearBtn, 'click', () => {
      clearBtn.classList.add('hidden');
      confirmRow.classList.remove('hidden');
    }),
    on(noBtn, 'click', () => {
      confirmRow.classList.add('hidden');
      clearBtn.classList.remove('hidden');
    }),
    on(yesBtn, 'click', () => {
      clearScores();
      state.setLastRecordId(null);
      confirmRow.classList.add('hidden');
      clearBtn.classList.remove('hidden');
      renderTable();
    })
  );

  dangerZone.append(clearBtn, confirmRow);
  screen.append(dangerZone);

  container.append(screen);

  /* ---------- 테이블 렌더링 ---------- */
  function renderTable() {
    const highlightId = state.getLastRecordId();
    const rows = getScores()
      .filter((s) => s.category === selectedCategory && s.difficulty === selectedDifficulty)
      // 동점이면 소요 시간이 짧은 쪽, 그래도 같으면 먼저 기록한 쪽이 상위
      .sort(
        (a, b) =>
          b.score - a.score ||
          a.totalTime - b.totalTime ||
          new Date(a.playedAt) - new Date(b.playedAt)
      )
      .slice(0, RANKING_TOP_N);

    tableWrap.innerHTML = '';

    if (rows.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty';
      empty.textContent = '아직 기록이 없습니다.';
      tableWrap.append(empty);
      return;
    }

    const table = document.createElement('table');
    table.className = 'ranking-table';

    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    ['순위', '닉네임', '점수', '정답', '날짜'].forEach((label) => {
      const th = document.createElement('th');
      th.textContent = label;
      headRow.append(th);
    });
    thead.append(headRow);

    const tbody = document.createElement('tbody');
    rows.forEach((record, index) => {
      const tr = document.createElement('tr');
      if (record.id === highlightId) tr.classList.add('is-mine');

      const medals = ['🥇', '🥈', '🥉'];
      const cells = [
        medals[index] ?? String(index + 1),
        record.nickname,
        `${formatScore(record.score)}점`,
        `${record.correctCount} / 10`,
        new Date(record.playedAt).toLocaleDateString('ko-KR'),
      ];

      cells.forEach((value, cellIndex) => {
        const td = document.createElement('td');
        if (cellIndex === 0 && index < 3) td.className = 'rank-medal';
        // 사용자 입력(닉네임)은 textContent 로만 삽입한다.
        td.textContent = value;
        tr.append(td);
      });

      tbody.append(tr);
    });

    table.append(thead, tbody);
    tableWrap.append(table);
  }

  function syncTabs() {
    categoryTabs.sync();
    difficultyTabs.sync();
  }

  renderTable();
  syncTabs();

  return () => cleanups.forEach((off) => off());
}

/** 탭 버튼 그룹 생성 */
function createTabs(items, getSelected, onSelect, cleanups) {
  const element = document.createElement('div');
  element.className = 'tabs';

  const buttons = items.map((item) => {
    const btn = document.createElement('button');
    btn.className = 'tab';
    btn.textContent = item.name;
    btn.dataset.id = item.id;
    cleanups.push(on(btn, 'click', () => onSelect(item.id)));
    element.append(btn);
    return btn;
  });

  function sync() {
    const selected = getSelected();
    buttons.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.id === selected);
      btn.setAttribute('aria-pressed', String(btn.dataset.id === selected));
    });
  }

  return { element, sync };
}
