import { cellAt } from './grid.js';
import { dist } from './util.js';

/** 두 점 사이 시선. 지면 높이 + 장애물 높이가 시선 높이를 넘으면 막힘. 양 끝 칸은 제외. */
export function hasLOS(g, a, b, rules) {
  const ca = cellAt(g, a.x, a.y);
  const cb = cellAt(g, b.x, b.y);
  if (!ca || !cb) return false;
  const ea = ca.level + rules.eyeHeight;
  const eb = cb.level + rules.eyeHeight;
  const d = dist(a, b);
  const steps = Math.max(1, Math.ceil(d / 0.25));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const c = cellAt(g, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
    if (!c) return false;
    if (c === ca || c === cb) continue;
    const top = c.level + c.blockHeight;
    if (top > ea + (eb - ea) * t) return false;
  }
  return true;
}

export function sightRange(g, rules, t) {
  const c = cellAt(g, t.x, t.y);
  return rules.sight.base + (c ? c.level : 0) * rules.sight.perLevel;
}

/** a 가 b 를 볼 수 있나 (거리, 시선, 숲 은폐) */
export function canSee(g, rules, a, b) {
  const d = dist(a, b);
  if (d > sightRange(g, rules, a)) return false;
  const cb = cellAt(g, b.x, b.y);
  if (cb && cb.name === 'forest' && d > rules.sight.forestRevealDist) return false;
  return hasLOS(g, a, b, rules);
}
