import { clamp, lerp, normAngle, angDiff, dist, deg } from './util.js';
import { makeRng } from './rng.js';
import { parseGrid, cellAt } from './grid.js';
import { hasLOS, canSee } from './los.js';
import { findPath } from './path.js';
import { byId, enemiesOf, isVisible, clearMove } from './orders.js';
import { aiThink } from './ai.js';

export function createSim(data, mission) {
  const rules = data.rules;
  const grid = parseGrid(mission.map, rules.terrain);
  const sim = {
    data,
    rules,
    grid,
    mission,
    rng: makeRng(mission.seed),
    time: 0,
    tick: 0,
    tanks: [],
    events: [],
    log: [],
    known: { player: {}, enemy: {} },
    visible: { player: new Set(), enemy: new Set() },
    result: null,
    stats: { shots: 0, hits: 0, lost: 0, killed: 0 },
  };
  for (const u of mission.units) {
    const spec = data.tanks.tanks.find((s) => s.id === u.type);
    if (!spec) throw new Error('알 수 없는 전차 종류: ' + u.type);
    const h = deg(u.hullDeg || 0);
    sim.tanks.push({
      id: u.id, team: u.team, type: spec.id, spec,
      x: u.x, y: u.y, hull: h, tur: h,
      hp: spec.hp, reload: 0, alive: true, revealT: 0, speedNow: 0,
      order: { moveTo: null, reverse: false, attack: null, holdFire: false },
      path: [], autoPath: false, replanT: 0, target: null, avoidSide: 1, stuckT: 0,
      role: u.role || 'defend', post: { x: u.x, y: u.y }, spawn: { x: u.x, y: u.y },
      patrol: u.patrol || null, patrolIdx: 0,
    });
  }
  updateVisibility(sim);
  return sim;
}

function updateVisibility(sim) {
  const { grid, rules } = sim;
  for (const team of ['player', 'enemy']) {
    const vis = new Set();
    const mine = sim.tanks.filter((t) => t.alive && t.team === team);
    for (const e of enemiesOf(sim, team)) {
      let seen = e.revealT > 0;
      for (let i = 0; !seen && i < mine.length; i++) seen = canSee(grid, rules, mine[i], e);
      if (seen) {
        vis.add(e.id);
        sim.known[team][e.id] = { x: e.x, y: e.y, hull: e.hull, time: sim.time };
      }
    }
    sim.visible[team] = vis;
  }
}

function targetOf(sim, t) {
  const id = t.order.attack;
  if (id == null) return null;
  const e = byId(sim, id);
  if (!e || !e.alive) {
    t.order.attack = null;
    return null;
  }
  return e;
}

function planOrders(sim, t, dt) {
  const { grid, rules } = sim;
  const o = t.order;
  const e = targetOf(sim, t);
  t.target = e;
  if (o.moveTo && !t.path.length) clearMove(t);
  if (o.moveTo || !e) {
    if (!e && t.autoPath && !o.moveTo) {
      t.path = [];
      t.autoPath = false;
    }
    return;
  }
  const vis = isVisible(sim, t.team, e);
  const kn = sim.known[t.team][e.id];
  const tp = vis ? e : kn;
  if (!tp) {
    o.attack = null;
    t.target = null;
    return;
  }
  const range = t.spec.gun.range;
  const inRange = vis && dist(t, e) <= range * 0.97 && hasLOS(grid, t, e, rules);
  if (inRange) {
    if (t.autoPath) {
      t.path = [];
      t.autoPath = false;
    }
    return;
  }
  t.replanT -= dt;
  if (t.replanT <= 0 || !t.path.length) {
    t.replanT = 1;
    const p = findPath(grid, rules, t.x, t.y, {
      pred: (x, y) => Math.hypot(x - tp.x, y - tp.y) <= range * 0.8 && hasLOS(grid, { x, y }, tp, rules),
    });
    if (p && p.length) {
      t.path = p;
      t.autoPath = true;
    } else if (p && !p.length && !vis) {
      // 마지막 위치까지 왔는데 적이 없다: 추격 포기
      o.attack = null;
      t.target = null;
      t.path = [];
      t.autoPath = false;
    }
  }
}

function moveTank(sim, t, dt) {
  const { grid, rules } = sim;
  const spec = t.spec;
  t.speedNow = 0;
  // 앞길의 경유점 정리: 다른 전차가 차지한 점, 이미 지나친 점은 건너뛴다. 목적지가 점유됐으면 가까이 가서 도착 처리
  const occupied = (pt, pad) => sim.tanks.some((o) => o !== t && o.alive && Math.hypot(o.x - pt.x, o.y - pt.y) < rules.tankRadius * 2 + pad);
  while (t.path.length > 1 && (occupied(t.path[0], 0.2) || Math.hypot(t.x - t.path[1].x, t.y - t.path[1].y) < Math.hypot(t.path[0].x - t.path[1].x, t.path[0].y - t.path[1].y) - 0.01)) t.path.shift();
  if (t.path.length === 1 && occupied(t.path[0], 0) && Math.hypot(t.x - t.path[0].x, t.y - t.path[0].y) < rules.tankRadius * 2 + 0.7) t.path.shift();
  if (!t.path.length) return;
  const wp = t.path[0];
  const dx = wp.x - t.x;
  const dy = wp.y - t.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.12) {
    t.path.shift();
    return;
  }
  const reverse = !!(t.order.moveTo && t.order.reverse && !t.autoPath);
  let want = Math.atan2(dy, dx);
  if (reverse) want = normAngle(want + Math.PI);
  const diff = angDiff(t.hull, want);
  const maxTurn = deg(spec.move.hullTurnSpeed) * dt;
  t.hull = normAngle(t.hull + clamp(diff, -maxTurn, maxTurn));
  if (Math.abs(diff) > deg(rules.turnInPlaceDeg)) return;
  const cell = cellAt(grid, t.x, t.y);
  const ncell = cellAt(grid, wp.x, wp.y) || cell;
  let mult = ncell.speed;
  if (ncell.level > cell.level) mult *= rules.uphillSpeedMult;
  const base = reverse ? spec.move.reverseSpeed : spec.move.speed;
  const speed = base * mult * Math.max(0.3, Math.cos(diff));
  const step = Math.min(speed * dt, d);
  const baseAng = Math.atan2(dy, dx);
  const side = t.avoidSide || 1;
  const tries = [0];
  for (const a of rules.avoid.angleDeg) tries.push(side * deg(a), -side * deg(a));
  let nx = t.x;
  let ny = t.y;
  let moved = false;
  const R2 = rules.tankRadius * 2;
  const look = Math.min(d, 1.5);
  const stepFree = (cx, cy) => {
    const c2 = cellAt(grid, cx, cy);
    if (!c2 || c2.blocks) return false;
    for (const o of sim.tanks) {
      if (o === t || !o.alive) continue;
      const dn = Math.hypot(o.x - cx, o.y - cy);
      if (dn < R2 && dn < Math.hypot(o.x - t.x, o.y - t.y)) return false;
    }
    return true;
  };
  // 앞쪽 탐색점이 비어 있는 방향을 먼저 고르고, 없으면 한 걸음이라도 갈 수 있는 방향
  const clearAhead = (ang) => {
    const px = t.x + Math.cos(ang) * look;
    const py = t.y + Math.sin(ang) * look;
    const pc = cellAt(grid, px, py);
    if (!pc || pc.blocks) return false;
    for (const o of sim.tanks) {
      if (o === t || !o.alive) continue;
      if (Math.hypot(o.x - px, o.y - py) < R2 + 0.1) return false;
    }
    return true;
  };
  let pick = -1;
  for (let i = 0; i < tries.length; i++) {
    const ang = baseAng + tries[i];
    if (clearAhead(ang) && stepFree(t.x + Math.cos(ang) * step, t.y + Math.sin(ang) * step)) { pick = i; break; }
  }
  if (pick < 0) {
    for (let i = 0; i < tries.length; i++) {
      const ang = baseAng + tries[i];
      if (stepFree(t.x + Math.cos(ang) * step, t.y + Math.sin(ang) * step)) { pick = i; break; }
    }
  }
  if (pick >= 0) {
    const ang = baseAng + tries[pick];
    nx = t.x + Math.cos(ang) * step;
    ny = t.y + Math.sin(ang) * step;
    moved = true;
    if (pick > 0) t.avoidSide = tries[pick] > 0 ? 1 : -1;
  }
  if (!moved) {
    t.stuckT += dt;
    if (t.stuckT > rules.avoid.stuckSwapSec) { t.avoidSide = -side; t.stuckT = 0; }
    return;
  }
  t.stuckT = 0;
  t.x = nx;
  t.y = ny;
  t.speedNow = step / dt;
}

function nearestVisible(sim, t) {
  let best = null;
  let bd = 1e9;
  for (const e of enemiesOf(sim, t.team)) {
    if (!isVisible(sim, t.team, e)) continue;
    const d = dist(t, e);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}

function turretTank(sim, t, dt) {
  const { rules } = sim;
  const spec = t.spec;
  const arc = deg(spec.turret.arc);
  const fixed = spec.turret.arc < 360;
  let aim = null;
  const e = t.target;
  if (e) aim = isVisible(sim, t.team, e) ? e : sim.known[t.team][e.id] || null;
  if (!aim) aim = nearestVisible(sim, t);
  t.aim = aim;
  let desired;
  if (aim) desired = Math.atan2(aim.y - t.y, aim.x - t.x);
  else if (t.path.length) desired = t.hull;
  else desired = t.tur;
  if (fixed) {
    // 고정 포신: 차체가 못 돌리는 중이면 가능한 범위까지만, 서 있으면 차체를 돌려 맞춘다
    const rel = normAngle(desired - t.hull);
    if (Math.abs(rel) > arc / 2) {
      if (aim && !t.path.length) {
        const turn = deg(spec.move.hullTurnSpeed) * dt;
        const need = rel - Math.sign(rel) * (arc / 2 - deg(1));
        t.hull = normAngle(t.hull + clamp(need, -turn, turn));
      }
      desired = t.hull + Math.sign(rel) * (arc / 2);
    }
  }
  const maxT = deg(spec.turret.turnSpeed) * dt;
  t.tur = normAngle(t.tur + clamp(angDiff(t.tur, desired), -maxT, maxT));
  if (fixed) {
    const rel = normAngle(t.tur - t.hull);
    if (Math.abs(rel) > arc / 2) t.tur = normAngle(t.hull + Math.sign(rel) * (arc / 2));
  }
}

function pickFireTarget(sim, t) {
  const { grid, rules } = sim;
  const range = t.spec.gun.range;
  const e = t.target;
  if (e) {
    if (isVisible(sim, t.team, e) && dist(t, e) <= range && hasLOS(grid, t, e, rules)) return e;
    return null;
  }
  if (rules.autoFire && !t.order.holdFire) {
    const n = nearestVisible(sim, t);
    if (n && dist(t, n) <= range && hasLOS(grid, t, n, rules)) return n;
  }
  return null;
}

function faceHit(rules, e, a) {
  const toShooter = Math.atan2(a.y - e.y, a.x - e.x);
  const rel = Math.abs(angDiff(e.hull, toShooter));
  if (rel < deg(rules.face.frontDeg)) return 'front';
  if (rel > deg(rules.face.rearDeg)) return 'rear';
  return 'side';
}

function coverMult(sim, a, e) {
  const { grid, rules } = sim;
  const h = rules.hit;
  const ec = cellAt(grid, e.x, e.y);
  const ac = cellAt(grid, a.x, a.y);
  let m = 1;
  if (ec.name === 'forest') m *= h.coverForest;
  else {
    const d = dist(a, e) || 1;
    const px = e.x + ((a.x - e.x) / d) * 1.0;
    const py = e.y + ((a.y - e.y) / d) * 1.0;
    const pc = cellAt(grid, px, py);
    if (pc && pc !== ec && pc.blockHeight > 0 && pc.name !== 'forest') m *= h.coverBlocker;
  }
  const dl = ac.level - ec.level;
  const hm = dl >= 0 ? Math.pow(h.perLevelHigh, dl) : Math.pow(h.perLevelLow, -dl);
  return m * clamp(hm, h.minHeightMult, h.maxHeightMult);
}

function fire(sim, a, e) {
  const { rules } = sim;
  const gun = a.spec.gun;
  const d = dist(a, e);
  a.reload = 60 / gun.rateOfFire;
  a.revealT = rules.revealAfterShot;
  sim.stats.shots++;
  let p = lerp(rules.hit.nearChance, rules.hit.farChance, clamp(d / gun.range, 0, 1));
  p *= coverMult(sim, a, e);
  if (a.speedNow > 0.05) p *= rules.hit.movingMult;
  p = clamp(p, rules.hit.minChance, rules.hit.maxChance);
  const roll = sim.rng();
  const ev = { type: 'shot', from: a.id, to: e.id, x1: a.x, y1: a.y, x2: e.x, y2: e.y, chance: p, result: 'miss', dmg: 0, face: null, kill: false, time: sim.time };
  if (roll < p) {
    const face = faceHit(rules, e, a);
    const dr = sim.data.tanks.damageRule;
    const pen = gun.penetration * (1 - dr.rangePenetrationLossAtMax * clamp(d / gun.range, 0, 1));
    const armor = e.spec.armor[face];
    const frac = clamp((pen / armor - dr.noDamageBelowArmorRatio) / (1 - dr.noDamageBelowArmorRatio), 0, 1);
    const v = 1 + (sim.rng() - 0.5) * 2 * rules.damageVariance;
    const dmg = Math.round(gun.damage * frac * v);
    ev.face = face;
    if (dmg > 0) {
      ev.result = 'hit';
      ev.dmg = dmg;
      e.hp -= dmg;
      sim.stats.hits++;
      if (e.hp <= 0) {
        e.hp = 0;
        e.alive = false;
        e.path = [];
        e.order = { moveTo: null, reverse: false, attack: null, holdFire: false };
        ev.kill = true;
        if (e.team === 'player') sim.stats.lost++;
        else sim.stats.killed++;
      }
    } else ev.result = 'bounce';
  }
  sim.events.push(ev);
}

export function step(sim) {
  if (sim.result) return;
  const dt = sim.rules.dt;
  sim.time += dt;
  sim.tick++;
  updateVisibility(sim);
  if (sim.tick % Math.round(sim.rules.ai.interval / dt) === 0) aiThink(sim);
  for (const t of sim.tanks) {
    if (!t.alive) continue;
    if (t.revealT > 0) t.revealT -= dt;
    planOrders(sim, t, dt);
    moveTank(sim, t, dt);
  }
  for (const t of sim.tanks) {
    if (!t.alive) continue;
    turretTank(sim, t, dt);
  }
  const tol = deg(sim.rules.aimToleranceDeg);
  for (const t of sim.tanks) {
    if (!t.alive) continue;
    if (t.reload > 0) t.reload -= dt;
    if (t.reload > 0) continue;
    const e = pickFireTarget(sim, t);
    if (!e) continue;
    const aimAng = Math.atan2(e.y - t.y, e.x - t.x);
    if (Math.abs(angDiff(t.tur, aimAng)) <= tol) fire(sim, t, e);
  }
  const pAlive = sim.tanks.some((t) => t.alive && t.team === 'player');
  const eAlive = sim.tanks.some((t) => t.alive && t.team === 'enemy');
  if (!eAlive) sim.result = 'win';
  else if (!pAlive) sim.result = 'lose';
}

/** 기록된 명령을 틱에 맞춰 넣으며 끝까지(또는 maxTicks) 돌린다 — 같은 입력이면 같은 결과 */
export function replay(sim, log, maxTicks, issueFn) {
  let i = 0;
  while (!sim.result && sim.tick < maxTicks) {
    while (i < log.length && log[i].tick <= sim.tick) {
      issueFn(sim, log[i].ids, log[i].cmd);
      i++;
    }
    step(sim);
  }
}
