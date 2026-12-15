import { dist, deg } from './util.js';
import { t as tr } from './text.js';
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
  t.order.holdFire = false;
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
    const hold = !!cmd.holdFire;
    const strokePts = cmd.points && cmd.points.length > 1 ? cmd.points : null;
    const dest = strokePts ? strokePts[strokePts.length - 1] : { x: cmd.x, y: cmd.y };
    const cx = tanks.reduce((s, t) => s + t.x, 0) / n;
    const cy = tanks.reduce((s, t) => s + t.y, 0) / n;
    // 끝점에서 옆으로 벌려 서는 방향: 마지막 구간(또는 부대 -> 목표) 방향의 수직
    let vx;
    let vy;
    if (strokePts) {
      const q = strokePts[Math.max(0, strokePts.length - 2)];
      vx = dest.x - q.x;
      vy = dest.y - q.y;
    } else {
      vx = dest.x - cx;
      vy = dest.y - cy;
    }
    const len = Math.hypot(vx, vy) || 1;
    vx /= len;
    vy /= len;
    const px = -vy;
    const py = vx;
    const spacing = 1.8;
    const sorted = n > 1 ? tanks.slice().sort((a, b) => a.x * px + a.y * py - (b.x * px + b.y * py)) : tanks;
    let ok = false;
    sorted.forEach((t, i) => {
      const k = n > 1 ? (i - (n - 1) / 2) * spacing : 0;
      const off = { x: px * k, y: py * k };
      t.order.attack = null;
      if (strokePts) {
        const r = buildStrokePath(sim, t, strokePts, off);
        if (r) {
          t.order.moveTo = r.dest;
          t.order.reverse = !!cmd.reverse;
          t.order.holdFire = hold;
          t.path = r.path;
          t.autoPath = false;
          ok = true;
        }
      } else if (setMove(sim, t, dest.x + off.x, dest.y + off.y, cmd.reverse)) {
        t.order.holdFire = hold;
        ok = true;
      }
    });
    return ok;
  }
  return false;
}

/** 그린 선(점 목록)을 따라가는 경로. 점 사이는 길찾기로 이어 장애물을 우회한다. */
export function buildStrokePath(sim, t, pts, off) {
  const g = sim.grid;
  const route = pts.slice(0, -1);
  const last = pts[pts.length - 1];
  route.push({ x: last.x + off.x, y: last.y + off.y });
  let cur = { x: t.x, y: t.y };
  const out = [];
  for (const p of route) {
    const c = nearestPassable(g, p.x, p.y);
    if (!c) continue;
    const seg = findPath(g, sim.rules, cur.x, cur.y, { x: c.x, y: c.y });
    if (!seg) return null;
    out.push(...seg);
    cur = c;
  }
  return out.length ? { path: out, dest: cur } : null;
}

export function orderText(sim, t) {
  if (!t.alive) return tr('oDead');
  const o = t.order;
  const e = o.attack != null ? byId(sim, o.attack) : null;
  const mv = o.reverse ? tr('oReverse') : tr('oMove');
  if (e && o.moveTo) return mv + ' + ' + tr('oAttack');
  if (o.moveTo && o.holdFire) return tr('oHold');
  if (o.moveTo) return mv + ' + ' + tr('oAuto');
  if (e) return t.autoPath ? tr('oApproach') : tr('oAttack');
  return tr('oIdle');
}

export function facingTo(a, b) {
  return Math.atan2(b.y - a.y, b.x - a.x);
}

export { cellAt, deg, dist };
