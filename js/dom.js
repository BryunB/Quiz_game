/**
 * DOM 유틸리티.
 * 사용자 입력(닉네임 등)이 innerHTML 로 들어가는 사고를 막기 위해
 * 모든 문자열 삽입은 escapeHtml 을 거치는 것을 원칙으로 한다.
 */

/** HTML 특수문자 이스케이프 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 컨테이너 안에서 셀렉터로 요소 찾기 */
export function $(selector, root = document) {
  return root.querySelector(selector);
}

/** 컨테이너 안에서 셀렉터로 요소 모두 찾기 (배열) */
export function $$(selector, root = document) {
  return Array.from(root.querySelectorAll(selector));
}

/**
 * 이벤트 리스너를 등록하고 해제 함수를 돌려준다.
 * 화면 cleanup 에서 호출해 리스너 누수를 막는다.
 */
export function on(target, type, handler, options) {
  target.addEventListener(type, handler, options);
  return () => target.removeEventListener(type, handler, options);
}

/** 초를 "1분 23초" 형태로 포맷 */
export function formatDuration(seconds) {
  const total = Math.max(0, Math.round(seconds));
  const min = Math.floor(total / 60);
  const sec = total % 60;
  return min > 0 ? `${min}분 ${sec}초` : `${sec}초`;
}

/** 점수를 천 단위 구분 기호로 포맷 */
export function formatScore(score) {
  return Number(score ?? 0).toLocaleString('ko-KR');
}

/** 사용자가 모션 최소화를 설정했는지 (PRD §7 접근성) */
export function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * 숫자를 0에서 target 까지 세어 올리는 연출.
 * 모션 최소화 설정이거나 rAF 를 쓸 수 없으면 즉시 최종값을 넣는다.
 * @returns {Function} 중간에 멈추는 정리 함수
 */
export function countUp(element, target, { duration = 700, format = formatScore } = {}) {
  const finish = () => { element.textContent = `${format(target)}점`; };

  if (prefersReducedMotion() || typeof requestAnimationFrame !== 'function') {
    finish();
    return () => {};
  }

  let rafId = null;
  const startedAt = Date.now();

  const step = () => {
    const progress = Math.min(1, (Date.now() - startedAt) / duration);
    // ease-out cubic
    const eased = 1 - (1 - progress) ** 3;
    element.textContent = `${format(Math.round(target * eased))}점`;

    if (progress < 1) rafId = requestAnimationFrame(step);
    else finish();
  };

  finish();               // 연출이 끊겨도 최종값이 남도록 먼저 채운다
  element.textContent = `${format(0)}점`;
  rafId = requestAnimationFrame(step);

  return () => {
    if (rafId !== null) cancelAnimationFrame(rafId);
    finish();
  };
}
