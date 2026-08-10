/**
 * 문제별 카운트다운 타이머 (PRD §4.4 F-04-3, F-04-4)
 *
 * setInterval 을 화면 코드에 직접 쓰지 않고 이 모듈로 감싼다.
 * stop() 은 몇 번 호출해도 안전하며, 한 번 끝난 타이머는 다시 tick 하지 않는다.
 * → 좀비 타이머·중복 실행을 구조적으로 막기 위함.
 */

const TICK_MS = 100;

/**
 * @param {object} options
 * @param {number} options.duration 제한시간(초)
 * @param {(remaining: number) => void} options.onTick 남은 시간(초, 소수) 전달
 * @param {() => void} options.onExpire 시간 초과 시 1회만 호출
 */
export function createTimer({ duration, onTick, onExpire }) {
  let intervalId = null;
  let startedAt = null;
  let finished = false;
  let stoppedRemaining = null;

  function remaining() {
    if (stoppedRemaining !== null) return stoppedRemaining;
    if (startedAt === null) return duration;
    const elapsed = (Date.now() - startedAt) / 1000;
    return Math.max(0, duration - elapsed);
  }

  function tick() {
    const left = remaining();
    onTick?.(left);

    if (left <= 0 && !finished) {
      finished = true;
      stop();
      onExpire?.();
    }
  }

  function start() {
    if (intervalId !== null || finished) return;
    startedAt = Date.now();
    stoppedRemaining = null;
    onTick?.(duration);
    intervalId = setInterval(tick, TICK_MS);
  }

  /** 타이머 정지. 정지 시점의 남은 시간을 고정해 이후 조회에도 같은 값을 준다. */
  function stop() {
    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
    if (stoppedRemaining === null) {
      stoppedRemaining = remaining();
    }
    return stoppedRemaining;
  }

  return {
    start,
    stop,
    getRemaining: remaining,
    /** 이미 소요된 시간(초) */
    getElapsed: () => duration - remaining(),
    isRunning: () => intervalId !== null,
  };
}
