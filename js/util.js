export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const deg = (d) => (d * Math.PI) / 180;
export function normAngle(a) {
  a %= TAU;
  if (a > Math.PI) a -= TAU;
  else if (a < -Math.PI) a += TAU;
  return a;
}
/** from -> to 의 부호 있는 최소 각도 차 */
export const angDiff = (from, to) => normAngle(to - from);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
