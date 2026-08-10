/**
 * 화면 전환 관리 (PRD §6 — S1~S6)
 *
 * #app 컨테이너 하나에 화면을 렌더링하고 교체하는 SPA 방식.
 * 각 화면의 render 함수는 선택적으로 cleanup 함수를 반환할 수 있으며,
 * 라우터는 다음 화면을 그리기 전에 반드시 이전 cleanup 을 호출한다.
 * → 타이머·이벤트 리스너 누수를 구조적으로 막기 위한 장치 (2단계 타이머의 전제).
 */

/** @type {Map<string, (container: HTMLElement, params: object) => (void|Function)>} */
const screens = new Map();

/** @type {Function|null} 현재 화면의 정리 함수 */
let currentCleanup = null;

/** @type {string|null} 현재 화면 id */
let currentScreen = null;

/** @type {object} 현재 화면에 전달된 파라미터 (뒤로 가기 복원용) */
let currentParams = {};

/** 뒤로 가기용 이력 스택 — [{ id, params }] */
const historyStack = [];

let container = null;

export const SCREENS = {
  HOME: 'home',
  CATEGORY: 'category',
  DIFFICULTY: 'difficulty',
  QUIZ: 'quiz',
  RESULT: 'result',
  RANKING: 'ranking',
};

export function init(rootElement) {
  container = rootElement;
}

export function register(id, renderFn) {
  screens.set(id, renderFn);
}

export function getCurrentScreen() {
  return currentScreen;
}

/**
 * 화면 전환.
 * @param {string} id SCREENS 값
 * @param {object} params 화면에 전달할 파라미터
 * @param {{ replace?: boolean }} options replace=true 면 이력에 남기지 않고 현재 화면을 대체
 */
export function navigate(id, params = {}, options = {}) {
  const renderFn = screens.get(id);
  if (!renderFn) {
    throw new Error(`등록되지 않은 화면입니다: ${id}`);
  }

  // 이전 화면 정리 (타이머·리스너 해제)
  if (typeof currentCleanup === 'function') {
    currentCleanup();
  }
  currentCleanup = null;

  if (currentScreen && !options.replace) {
    historyStack.push({ id: currentScreen, params: currentParams });
  }

  currentScreen = id;
  currentParams = params;

  container.innerHTML = '';
  container.scrollTop = 0;

  const cleanup = renderFn(container, params);
  currentCleanup = typeof cleanup === 'function' ? cleanup : null;
}

/** 이력 스택 기준 뒤로 가기. 이력이 없으면 홈으로. */
export function goBack() {
  const previous = historyStack.pop();
  if (!previous) {
    navigate(SCREENS.HOME, {}, { replace: true });
    return;
  }
  navigate(previous.id, previous.params, { replace: true });
}

/** 이력 초기화 (게임 종료 후 홈으로 돌아갈 때 등) */
export function resetHistory() {
  historyStack.length = 0;
}

/** 라우터를 거치지 않는 전체 화면 오류 표시 (문제 데이터 로드 실패 등) */
export function renderFatalError(message) {
  if (typeof currentCleanup === 'function') currentCleanup();
  currentCleanup = null;
  container.innerHTML = '';

  const box = document.createElement('div');
  box.className = 'screen error-screen';

  const title = document.createElement('h1');
  title.textContent = '⚠️ 오류';

  const text = document.createElement('p');
  text.className = 'error-message';
  text.textContent = message;

  box.append(title, text);
  container.append(box);
}
