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
  // 스크린리더가 "대화상자"로 인식하도록 role·aria 를 부여하고,
  // 열려 있는 동안 포커스가 모달 밖으로 새지 않게 가둔다. (REVIEW R-05)
  const modal = document.createElement('div');
  modal.className = 'modal hidden';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'exit-modal-title');

  const modalBox = document.createElement('div');
  modalBox.className = 'modal-box';

  const modalText = document.createElement('p');
  modalText.id = 'exit-modal-title';
  modalText.textContent = '지금 나가면 진행 상황이 사라집니다. 나갈까요?';

  // 타이머가 멈추지 않는다는 사실을 미리 알린다. (REVIEW R-02)
  const modalHint = document.createElement('p');
  modalHint.className = 'modal-hint';
  modalHint.textContent = '⏱ 고민하는 동안에도 제한 시간은 계속 흐릅니다.';

  const modalActions = document.createElement('div');
  modalActions.className = 'actions';

  const confirmExitBtn = document.createElement('button');
  confirmExitBtn.className = 'btn btn-danger';
  confirmExitBtn.textContent = '나가기';

  const cancelExitBtn = document.createElement('button');
  cancelExitBtn.className = 'btn';
  cancelExitBtn.textContent = '계속하기';

  modalActions.append(confirmExitBtn, cancelExitBtn);
  modalBox.append(modalText, modalHint, modalActions);
  modal.append(modalBox);

  screen.append(topBar, progressBar, statusRow, questionEl, choiceList, feedback, keyHint);

  // 모달은 .screen 바깥에 붙인다. position:fixed 는 조상에 transform 이 걸리면
  // 그 조상 기준으로 배치되는데, .screen 에는 등장 애니메이션이 있다. (REVIEW R-13)
  container.append(screen, modal);

  /* ---------- 나가기 흐름 ---------- */
  //
  // 모달이 열려 있어도 타이머는 멈추지 않는다. (REVIEW R-02)
  // 남은 시간이 곧 점수(시간 보너스)인 게임이라, 모달로 시간을 멈출 수 있으면
  // 열고 닫기를 반복해 무제한으로 생각할 수 있는 점수 악용 통로가 된다.
  // 대신 모달 안에 "시간이 계속 흐른다"는 사실을 명시해 사용자를 놀라게 하지 않는다.
  //
  function openExitModal() {
    modal.classList.remove('hidden');
    cancelExitBtn.focus(); // 기본 포커스는 안전한 쪽("계속하기")에 둔다
  }

  function closeExitModal() {
    modal.classList.add('hidden');
    // 모달을 보는 사이 시간이 초과됐다면 피드백이 떠 있으므로 그쪽으로,
    // 아니면 모달을 연 버튼으로 포커스를 되돌린다.
    if (state.isAnsweredCurrent()) nextBtn.focus();
    else exitBtn.focus();
  }

  cleanups.push(
    on(exitBtn, 'click', openExitModal),
    on(cancelExitBtn, 'click', closeExitModal),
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

    // 모달이 열린 채 시간이 초과된 경우, 포커스를 모달 밖으로 빼앗지 않는다.
    // (모달을 닫을 때 closeExitModal 이 nextBtn 으로 옮겨 준다)
    if (modal.classList.contains('hidden')) nextBtn.focus();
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
        if (isModalOpen) closeExitModal();
        else openExitModal();
        return;
      }

      if (isModalOpen) {
        // 포커스 트랩 — Tab 이 모달 밖으로 빠져나가지 않게 두 버튼 사이를 순환시킨다.
        if (event.key === 'Tab') {
          event.preventDefault();
          const focusables = [confirmExitBtn, cancelExitBtn];
          const current = focusables.indexOf(event.target);
          const offset = event.shiftKey ? -1 : 1;
          const nextIndex = (current + offset + focusables.length) % focusables.length;
          focusables[current === -1 ? 0 : nextIndex].focus();
        }
        return;
      }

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
