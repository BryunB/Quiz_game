/**
 * 닉네임 비속어 필터 (PRD §4.6 F-06-4)
 *
 * 완벽한 차단이 목적이 아니라 순위표에 노골적인 욕설이 그대로 노출되는 것을 막는 수준.
 * 초성·공백·특수문자를 끼워 넣는 우회를 어느 정도 막기 위해
 * 비교 전에 공백과 기호를 제거하고 검사한다.
 */

const BLOCKED = [
  '시발', '씨발', '씨팔', '시팔', '싀발', 'ㅅㅂ', 'ㅆㅂ',
  '병신', 'ㅂㅅ', '븅신',
  '지랄', 'ㅈㄹ',
  '좆', '존나', 'ㅈㄴ',
  '개새', '새끼', 'ㅅㄲ',
  '미친놈', '미친년', '엿먹',
  '섹스', '보지', '자지',
  'fuck', 'shit', 'bitch', 'asshole', 'dick',
];

/** 비교용 정규화: 공백·기호 제거 후 소문자화 */
function normalize(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[\s~!@#$%^&*()\-_=+[\]{}|\\;:'",.<>/?`]/g, '');
}

/** 비속어 포함 여부 */
export function containsProfanity(nickname) {
  const normalized = normalize(nickname);
  if (normalized.length === 0) return false;
  return BLOCKED.some((word) => normalized.includes(word));
}
