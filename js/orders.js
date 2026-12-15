import { dist, deg } from './util.js';
import { cellAt, nearestPassable } from './grid.js';
import { findPath } from './path.js';

export const byId = (sim, id) => sim.tanks.find((t) => t.id === id);
export const enemiesOf = (sim, team) => sim.tanks.filter((t) => t.alive && t.team !== team);
export const isVisible = (sim, team, e) => sim.visible[team].has(e.id);

export function visibleEnemies(sim, team) {
  return enemiesOf(sim, team).filter((e) => isVisible(sim, team, e));
}

/** 이동 경로를 계산해 명령에 넣는다. 갈 수 없으면 false. (공격 명령은 건드리지 않음) */
export function setMove(sim, t, x, y, reverse = false) {
  const c = nearestPassable(sim.grid, x, y);
  if (!c) return false;
  const path = findPath(sim.grid, sim.rules, t.x, t.y, { x: c.x, y: c.y });
  if (!path) return false;
  t.order.moveTo = { x: c.x, y: c.y };
  t.order.reverse = !!reverse;
  t.path = path;
  t.autoPath = false;
  return true;
}

export function clearMove(t) {
  t.order.moveTo = null;
  t.order.reverse = false;
  t.path = [];
  t.autoPath = false;
}

/**
 * 플레이어 명령. 모든 명령은 sim.log 에 틱과 함께 기록된다(다시 보기/시험용).
 *  {type:'move', x, y, reverse}  이동만 (사격 안 함, 기존 공격 지정 해제)
 *  {type:'attack', target}       그 적을 공격 (이동 목표는 유지, 멀면 사거리까지 접근)
 *  {type:'stop'}                 모든 명령 취소
 */
export function issue(sim, ids, cmd) {
  const tanks = ids.map((id) => byId(sim, id)).filter((t) => t && t.alive && t.team === 'player');
  if (!tanks.length) return false;
  sim.log.push({ tick: sim.tick, ids: tanks.map((t) => t.id), cmd: { ...cmd } });
  if (cmd.type === 'stop') {
    for (const t of tanks) {
      clearMove(t);
      t.order.attack = null;
    }
    return true;
  }
  if (cmd.type === 'attack') {
    const e = byId(sim, cmd.target);
    if (!e || !e.alive || e.team === 'player') return false;
    for (const t of tanks) t.order.attack = e.id;
    return true;
  }
  if (cmd.type === 'move') {
    const n = tanks.length;
    let list = tanks.map((t) => ({ t, dx: 0, dy: 0 }));
    if (n > 1) {
      const cx = tanks.reduce((s, t) => s + t.x, 0) / n;
      const cy = tanks.reduce((s, t) => s + t.y, 0) / n;
      let vx = cmd.x - cx;
      let vy = cmd.y - cy;
      const len = Math.hypot(vx, vy) || 1;
      vx /= len;
      vy /= len;
      const px = -vy;
      const py = vx;
      const spacing = 1.8;
      const sorted = tanks.slice().sort((a, b) => a.x * px + a.y * py - (b.x * px + b.y * py));
      list = sorted.map((t, i) => ({ t, dx: px * (i - (n - 1) / 2) * spacing, dy: py * (i - (n - 1) / 2) * spacing }));
    }
    let ok = false;
    for (const { t, dx, dy } of list) {
      t.order.attack = null;
      if (setMove(sim, t, cmd.x + dx, cmd.y + dy, cmd.reverse)) ok = true;
    }
    return ok;
  }
  return false;
}

export function orderText(sim, t) {
  if (!t.alive) return '파괴';
  const o = t.order;
  const e = o.attack != null ? byId(sim, o.attack) : null;
  if (e && o.moveTo) return (o.reverse ? '후진' : '이동') + ' + 공격';
  if (e) return t.autoPath ? '접근 후 공격' : '공격';
  if (o.moveTo) return o.reverse ? '후진' : '이동';
  return '대기';
}

export function facingTo(a, b) {
  return Math.atan2(b.y - a.y, b.x - a.x);
}

export { cellAt, deg, dist };
