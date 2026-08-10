/**
 * S4 문제 풀이 + 즉시 피드백 (PRD §4.4 F-04, §4.5 F-05)
 *
 * 타이머는 문제마다 새로 만들고, 답 제출·화면 전환·중도 이탈 모든 경로에서 반드시 멈춘다.
 * 화면 cleanup 에서도 한 번 더 멈춰 좀비 타이머를 원천 차단한다.
 */

import { navigate, goBack, SCREENS } from '../router.js';
import {
  CHOICE_LABELS,
  QUESTIONS_PER_SESSION,
  TIMER_WARNING_SECONDS,
  getCategory,
  getDifficulty,
} from '../constants.js';
import * as state from '../state.js';
import { createTimer } from '../timer.js';
import { formatScore, on } from '../dom.js';

export function render(container, { categoryId, difficultyId }) {
  const cleanups = [];

  // 이전 세션이 남아 있으면 반드시 폐기하고 새로 시작한다.
  state.abortSession();

  try {
    state.startSession(categoryId, difficultyId);
  } catch (error) {
    return renderStartError(container, error.message, cleanups);
  }

  const category = getCategory(categoryId);
  const difficulty = getDifficulty(difficultyId);

  /** @type {ReturnType<typeof createTimer>|null} 현재 문제의 타이머 */
  let timer = null;

  function stopTimer() {
    if (timer) {
      timer.stop();
      timer = null;
    }
  }

  const screen = document.createElement('section');
  screen.className = 'screen quiz-screen';

  /* ---------- 상단 바 ---------- */
  const topBar = document.createElement('div');
  topBar.className = 'quiz-topbar';

  const badge = document.createElement('span');
  badge.className = 'badge';
  badge.textContent = `${category.name} · ${difficulty.name}`;

  const timerEl = document.createElement('span');
  timerEl.className = 'timer';
  timerEl.setAttribute('aria-live', 'polite');

  const exitBtn = document.createElement('button');
  exitBtn.className = 'btn btn-icon';
  exitBtn.textContent = '✕';
  exitBtn.setAttribute('aria-label', '게임 나가기');

  topBar.append(badge, timerEl, exitBtn);

  /* ---------- 진행 상황 ---------- */
  const progressBar = document.createElement('div');
  progressBar.className = 'progress';
  const progressFill = document.createElement('div');
  progressFill.className = 'progress-fill';
  progressBar.append(progressFill);

  const statusRow = document.createElement('div');
  statusRow.className = 'quiz-status';
  const progressText = document.createElement('span');
  const scoreText = document.createElement('span');
  const comboText = document.createElement('span');
  comboText.className = 'combo';
  statusRow.append(progressText, scoreText, comboText);

  /* ---------- 문제 ---------- */
  const questionEl = document.createElement('h2');
  questionEl.className = 'question-text';

  const choiceList = document.createElement('div');
  choiceList.className = 'choice-list';

  /* ---------- 피드백 ---------- */
  const feedback = document.createElement('div');
  feedback.className = 'feedback hidden';
  feedback.setAttribute('role', 'status');
  feedback.setAttribute('aria-live', 'polite');

  const feedbackTitle = document.createElement('p');
  feedbackTitle.className = 'feedback-title';

  const feedbackDetail = document.createElement('p');
  feedbackDetail.className = 'feedback-detail';

  const feedbackExplanation = document.createElement('p');
  feedbackExplanation.className = 'feedback-explanation';

  const nextBtn = document.createElement('button');
  nextBtn.className = 'btn btn-primary';

  const keyHint = document.createElement('p');
  keyHint.className = 'key-hint';
  keyHint.textContent = '숫자키 1~4 선택 · Enter 다음 · Esc 나가기';

  feedback.append(feedbackTitle, feedbackDetail, feedbackExplanation, nextBtn);

  /* ---------- 나가기 확인 모달 (F-04-6) ---------- */
  const modal = document.createElement('div');
  modal.className = 'modal hidden';

  const modalBox = document.createElement('div');
  modalBox.className = 'modal-box';

  const modalText = document.createElement('p');
  modalText.textContent = '지금 나가면 진행 상황이 사라집니다. 나갈까요?';

  const modalActions = document.createElement('div');
  modalActions.className = 'actions';

  const confirmExitBtn = document.createElement('button');
  confirmExitBtn.className = 'btn btn-danger';
  confirmExitBtn.textContent = '나가기';

  const cancelExitBtn = document.createElement('button');
  cancelExitBtn.className = 'btn';
  cancelExitBtn.textContent = '계속하기';

  modalActions.append(confirmExitBtn, cancelExitBtn);
  modalBox.append(modalText, modalActions);
  modal.append(modalBox);

  screen.append(topBar, progressBar, statusRow, questionEl, choiceList, feedback, keyHint, modal);
  container.append(screen);

  /* ---------- 나가기 흐름 ---------- */
  cleanups.push(
    on(exitBtn, 'click', () => {
      // 모달을 띄우는 동안 타이머를 멈춘다 (모달 뒤에서 시간이 흐르면 안 됨)
      if (timer) timer.stop();
      modal.classList.remove('hidden');
    }),
    on(cancelExitBtn, 'click', () => {
      modal.classList.add('hidden');
      // 이미 답한 문제면 타이머를 되살리지 않는다.
      if (!state.isAnsweredCurrent()) restartTimerForCurrentQuestion();
    }),
    on(confirmExitBtn, 'click', () => {
      stopTimer();
      state.abortSession();
      navigate(SCREENS.HOME, {}, { replace: true });
    })
  );

  /* ---------- 렌더링 로직 ---------- */

  let choiceCleanups = [];

  function clearChoiceListeners() {
    choiceCleanups.forEach((off) => off());
    choiceCleanups = [];
  }

  function updateTimerDisplay(remaining) {
    const shown = Math.ceil(remaining);
    timerEl.textContent = `⏱ ${shown}초`;
    timerEl.classList.toggle('is-warning', remaining <= TIMER_WARNING_SECONDS);
  }

  function startTimerForCurrentQuestion() {
    stopTimer();
    timer = createTimer({
      duration: difficulty.timeLimit,
      onTick: updateTimerDisplay,
      onExpire: () => handleAnswer(null),
    });
    timer.start();
  }

  /** 모달 취소 후 남은 시간으로 타이머 재개 */
  function restartTimerForCurrentQuestion() {
    const remaining = timer ? timer.getRemaining() : difficulty.timeLimit;
    timer = createTimer({
      duration: remaining,
      onTick: updateTimerDisplay,
      onExpire: () => handleAnswer(null),
    });
    timer.start();
  }

  function updateStatus() {
    const session = state.getSession();
    if (!session) return;
    scoreText.textContent = `점수 ${formatScore(session.score)}`;
    comboText.textContent = session.combo >= 2 ? `🔥 콤보 ${session.combo}` : '';
  }

  function renderQuestion() {
    const question = state.getCurrentQuestion();
    const number = state.getQuestionNumber();

    progressText.textContent = `${number} / ${QUESTIONS_PER_SESSION}`;
    progressFill.style.width = `${(number / QUESTIONS_PER_SESSION) * 100}%`;
    updateStatus();

    questionEl.textContent = `Q${number}. ${question.question}`;

    clearChoiceListeners();
    choiceList.innerHTML = '';

    question.choices.forEach((choice, index) => {
      const btn = document.createElement('button');
      btn.className = 'btn choice';
      btn.dataset.index = String(index);
      btn.dataset.key = String(index + 1); // CSS ::before 로 노출되는 단축키 번호
      btn.textContent = `${CHOICE_LABELS[index]} ${choice}`;
      btn.setAttribute('aria-label', `${index + 1}번 선택지: ${choice}`);
      choiceCleanups.push(on(btn, 'click', () => handleAnswer(index)));
      choiceList.append(btn);
    });

    feedback.classList.add('hidden');
    startTimerForCurrentQuestion();
  }

  function handleAnswer(selectedIndex) {
    // 연타 / 타이머 만료와 클릭이 겹치는 경우의 중복 채점 방지
    if (!state.hasActiveSession() || state.isAnsweredCurrent()) return;

    const remaining = timer ? timer.stop() : 0;
    timer = null;

    const result = state.submitAnswer(selectedIndex, remaining);
    updateTimerDisplay(remaining);
    showFeedback(result, selectedIndex);
  }

  function showFeedback(result, selectedIndex) {
    // 모든 선택지 비활성화 + 정답/오답 표시 (F-05-1, F-05-4)
    Array.from(choiceList.children).forEach((btn, index) => {
      btn.disabled = true;
      if (index === result.correctIndex) btn.classList.add('is-correct');
      else if (index === selectedIndex) btn.classList.add('is-wrong');
    });

    if (result.correct) {
      feedbackTitle.textContent = `✅ 정답입니다! +${formatScore(result.gained)}점`;
      feedbackTitle.className = 'feedback-title is-correct';

      const parts = [`시간 보너스 +${formatScore(result.bonus)}`];
      if (result.multiplier > 1) parts.push(`콤보 ×${result.multiplier.toFixed(1)}`);
      feedbackDetail.textContent = parts.join(' · ');
    } else {
      const label = CHOICE_LABELS[result.correctIndex];
      feedbackTitle.textContent = result.timedOut
        ? `⏱ 시간 초과! 정답은 ${label}번`
        : `❌ 아쉽네요, 정답은 ${label}번`;
      feedbackTitle.className = 'feedback-title is-wrong';
      feedbackDetail.textContent = '';
    }

    feedbackExplanation.textContent = result.explanation ?? '';
    updateStatus();

    // 마지막 문제면 "결과 보기" (F-05-5)
    nextBtn.textContent = state.isLastQuestion() ? '결과 보기 →' : '다음 문제 →';
    feedback.classList.remove('hidden');
    nextBtn.focus();
  }

  cleanups.push(
    on(nextBtn, 'click', () => {
      if (!state.hasActiveSession()) return;
      stopTimer();

      if (state.isLastQuestion()) {
        const result = state.finishSession();
        navigate(SCREENS.RESULT, { result }, { replace: true });
        return;
      }
      state.nextQuestion();
      renderQuestion();
    })
  );

  /* ---------- 키보드 조작 (PRD §7 접근성) ---------- */
  cleanups.push(
    on(document, 'keydown', (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;

      const isModalOpen = !modal.classList.contains('hidden');

      if (event.key === 'Escape') {
        event.preventDefault();
        if (isModalOpen) cancelExitBtn.click();
        else exitBtn.click();
        return;
      }

      if (isModalOpen) return;

      if (event.key === 'Enter') {
        // 버튼에 포커스가 있으면 브라우저가 알아서 클릭하므로 중복 처리하지 않는다.
        if (event.target === nextBtn) return;
        if (!feedback.classList.contains('hidden')) {
          event.preventDefault();
          nextBtn.click();
        }
        return;
      }

      if (event.key >= '1' && event.key <= '4') {
        const index = Number(event.key) - 1;
        const choice = choiceList.children[index];
        if (choice && !choice.disabled) {
          event.preventDefault();
          choice.click();
        }
      }
    })
  );

  renderQuestion();

  return () => {
    stopTimer();
    clearChoiceListeners();
    cleanups.forEach((off) => off());
  };
}

/** 세션 시작 실패 시 안내 화면 (조용한 실패 금지) */
function renderStartError(container, message, cleanups) {
  const screen = document.createElement('section');
  screen.className = 'screen error-screen';

  const title = document.createElement('h2');
  title.textContent = '게임을 시작할 수 없습니다';

  const text = document.createElement('p');
  text.className = 'error-message';
  text.textContent = message;

  const backBtn = document.createElement('button');
  backBtn.className = 'btn btn-primary';
  backBtn.textContent = '← 돌아가기';
  cleanups.push(on(backBtn, 'click', () => goBack()));

  screen.append(title, text, backBtn);
  container.append(screen);

  return () => cleanups.forEach((off) => off());
}
