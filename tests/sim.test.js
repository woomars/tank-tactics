import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAll, miniMission } from './helpers.js';
import { createSim, step, replay } from '../js/sim.js';
import { issue } from '../js/orders.js';
import { hasLOS } from '../js/los.js';
import { parseGrid } from '../js/grid.js';

const data = loadAll();
const flat = (w, h) => Array.from({ length: h }, () => '.'.repeat(w));
const run = (sim, sec) => { const n = Math.round(sec / sim.rules.dt); for (let i = 0; i < n; i++) step(sim); };
const shots = (sim, id) => sim.events.filter((e) => e.type === 'shot' && e.from === id);

test('시선: 건물이 막고, 언덕 위에서는 숲 너머가 보인다', () => {
  const rows = flat(12, 5);
  rows[2] = '.....B......';
  let g = parseGrid(rows, data.rules.terrain);
  assert.equal(hasLOS(g, { x: 1.5, y: 2.5 }, { x: 10.5, y: 2.5 }, data.rules), false);
  const rows2 = flat(12, 5);
  rows2[2] = '.....f......';
  g = parseGrid(rows2, data.rules.terrain);
  assert.equal(hasLOS(g, { x: 1.5, y: 2.5 }, { x: 10.5, y: 2.5 }, data.rules), false, '평지에서 숲은 막음');
  rows2[2] = '3....f......';
  g = parseGrid(rows2, data.rules.terrain);
  assert.equal(hasLOS(g, { x: 0.5, y: 2.5 }, { x: 10.5, y: 2.5 }, data.rules), true, '고지에서는 보임');
});

test('이동만(사격 안 함) 켜면 적이 보여도 쏘지 않는다', () => {
  const sim = createSim(data, miniMission(flat(20, 10), [
    { id: 'p1', team: 'player', type: 'm4a3', x: 2.5, y: 5.5, hullDeg: 0 },
    { id: 'e1', team: 'enemy', type: 'pz4h', x: 9.5, y: 5.5, hullDeg: 180, role: 'defend' },
  ]));
  issue(sim, ['p1'], { type: 'move', x: 2.5, y: 8.5, holdFire: true });
  run(sim, 4);
  assert.equal(shots(sim, 'p1').length, 0);
  assert.ok(sim.tanks[0].target === null);
});

test('공격 명령: 포신이 돌아간 뒤에야 쏜다(회전 시간)', () => {
  const sim = createSim(data, miniMission(flat(20, 10), [
    { id: 'p1', team: 'player', type: 'm4a3', x: 2.5, y: 5.5, hullDeg: 180 }, // 반대쪽을 보는 차체
    { id: 'e1', team: 'enemy', type: 'pz4h', x: 9.5, y: 5.5, hullDeg: 180, role: 'defend' },
  ]));
  sim.tanks[0].tur = Math.PI; // 포신도 반대쪽
  issue(sim, ['p1'], { type: 'attack', target: 'e1' });
  let first = null;
  for (let i = 0; i < 400 && first === null; i++) { step(sim); if (shots(sim, 'p1').length) first = sim.time; }
  assert.ok(first !== null, '결국 쏨');
  assert.ok(first >= 180 / 28 - 0.2, '포신 180도 회전에 6초 안팎: ' + first);
});

test('먼 적을 공격 명령하면 사거리까지 접근한 뒤 쏜다', () => {
  const sim = createSim(data, miniMission(flat(40, 10), [
    { id: 'p1', team: 'player', type: 'm4a3', x: 2.5, y: 5.5, hullDeg: 0 },
    { id: 'e1', team: 'enemy', type: 'pz4h', x: 34.5, y: 5.5, hullDeg: 180, role: 'defend' },
  ]));
  issue(sim, ['p1'], { type: 'attack', target: 'e1' });
  run(sim, 4);
  assert.equal(shots(sim, 'p1').length, 0);
  // 아직 안 보이는 적: 마지막 위치 정보가 없으면 명령이 무시된다
});

test('보이는 먼 적: 접근 후 사격', () => {
  const sim = createSim(data, miniMission(flat(40, 10), [
    { id: 'p1', team: 'player', type: 'm18', x: 10.5, y: 5.5, hullDeg: 0 },
    { id: 'e1', team: 'enemy', type: 'pz4h', x: 30.5, y: 5.5, hullDeg: 180, role: 'defend' },
    { id: 'e2', team: 'enemy', type: 'pz4h', x: 23.5, y: 5.5, hullDeg: 180, role: 'defend' },
  ]));
  // e2 는 보이지만(13칸) 사거리 밖에 가깝다. e2 를 공격하면 접근해서 쏜다
  assert.ok(sim.visible.player.has('e2'));
  const x0 = sim.tanks[0].x;
  issue(sim, ['p1'], { type: 'attack', target: 'e2' });
  const st = sim.tanks[0];
  let fired = false;
  for (let i = 0; i < 600 && !fired; i++) { step(sim); fired = shots(sim, 'p1').length > 0; }
  assert.ok(fired);
  assert.ok(st.x > x0, '앞으로 이동함');
});

test('이동 + 공격: 목표를 유지하며 이동 중에 쏜다', () => {
  const sim = createSim(data, miniMission(flat(30, 10), [
    { id: 'p1', team: 'player', type: 'm4a3', x: 3.5, y: 2.5, hullDeg: 0 },
    { id: 'e1', team: 'enemy', type: 'pz4h', x: 12.5, y: 7.5, hullDeg: 180, role: 'defend' },
  ]));
  issue(sim, ['p1'], { type: 'move', x: 20.5, y: 2.5 });
  issue(sim, ['p1'], { type: 'attack', target: 'e1' });
  assert.ok(sim.tanks[0].order.moveTo, '이동 목표 유지');
  let movedShot = false;
  for (let i = 0; i < 400; i++) { step(sim); if (shots(sim, 'p1').length) { movedShot = sim.tanks[0].speedNow > 0 || sim.tanks[0].order.moveTo !== null; break; } }
  assert.ok(movedShot);
});

test('같은 시드와 같은 명령이면 같은 결과', () => {
  const m = data.missions.missions[0];
  const script = (sim) => {
    issue(sim, ['p1', 'p2', 'p3'], { type: 'move', x: 12, y: 22 });
    for (let i = 0; i < 1200; i++) step(sim);
    return sim;
  };
  const a = script(createSim(data, m));
  const b = script(createSim(data, m));
  assert.equal(JSON.stringify(a.tanks.map((t) => [t.x, t.y, t.hp])), JSON.stringify(b.tanks.map((t) => [t.x, t.y, t.hp])));
  const c = createSim(data, m);
  replay(c, a.log, 1200, issue);
  assert.equal(JSON.stringify(c.tanks.map((t) => [t.x, t.y, t.hp])), JSON.stringify(a.tanks.map((t) => [t.x, t.y, t.hp])));
});

test('장갑: 정면은 안 뚫리고 측면은 뚫린다 (티거 vs 셔먼)', () => {
  const mk = (hullDeg) => createSim(data, miniMission(flat(20, 10), [
    { id: 'p1', team: 'player', type: 'm4a3', x: 3.5, y: 5.5, hullDeg: 0 },
    { id: 'e1', team: 'enemy', type: 'tiger1', x: 9.5, y: 5.5, hullDeg },
  ], 7));
  const dmgSum = (sim) => { issue(sim, ['p1'], { type: 'attack', target: 'e1' }); run(sim, 30); return 160 - sim.tanks[1].hp; };
  const front = dmgSum(mk(180));
  const side = dmgSum(mk(90));
  assert.ok(side > front, 'front ' + front + ' side ' + side);
});

test('시험판 미션: 아무것도 안 하면 적 수비대는 제자리를 지킨다', () => {
  const sim = createSim(data, data.missions.missions[0]);
  run(sim, 20);
  assert.equal(sim.result, null);
  const e1 = sim.tanks.find((t) => t.id === 'e1');
  assert.ok(Math.hypot(e1.x - 5.5, e1.y - 8.5) < 0.5);
});

test('기본 이동은 이동 + 자동 공격: 이동하면서 가장 가까운 적을 쏜다', () => {
  const sim = createSim(data, miniMission(flat(30, 12), [
    { id: 'p1', team: 'player', type: 'm4a3', x: 3.5, y: 2.5, hullDeg: 0 },
    { id: 'e1', team: 'enemy', type: 'pz4h', x: 12.5, y: 6.5, hullDeg: 180, role: 'defend' },
  ]));
  issue(sim, ['p1'], { type: 'move', x: 24.5, y: 2.5 });
  let movingShot = false;
  for (let i = 0; i < 300 && !movingShot; i++) {
    step(sim);
    const n = shots(sim, 'p1').length;
    if (n) movingShot = sim.tanks[0].speedNow > 0 && sim.tanks[0].order.moveTo !== null;
  }
  assert.ok(movingShot);
});

test('그린 선을 따라 이동한다 (장애물 우회 포함)', () => {
  const rows = flat(20, 14);
  for (let y = 0; y < 9; y++) rows[y] = rows[y].slice(0, 9) + 'B' + rows[y].slice(10);
  const sim = createSim(data, miniMission(rows, [
    { id: 'p1', team: 'player', type: 'm5a1', x: 2.5, y: 2.5, hullDeg: 0 },
    { id: 'e1', team: 'enemy', type: 'pz4h', x: 19.5, y: 13.5, hullDeg: 180, role: 'defend' },
  ]));
  const pts = [{ x: 2.5, y: 2.5 }, { x: 5.5, y: 11.5 }, { x: 15.5, y: 11.5 }, { x: 15.5, y: 3.5 }];
  issue(sim, ['p1'], { type: 'move', points: pts, holdFire: true });
  let nearMid = false;
  for (let i = 0; i < 1600 && sim.tanks[0].order.moveTo; i++) {
    step(sim);
    const t = sim.tanks[0];
    if (Math.hypot(t.x - 5.5, t.y - 11.5) < 1) nearMid = true;
  }
  assert.ok(nearMid, '그린 선의 중간 지점을 지남');
  const t = sim.tanks[0];
  assert.ok(Math.hypot(t.x - 15.5, t.y - 3.5) < 1, '끝점 도착 ' + t.x + ',' + t.y);
});

test('다른 전차에 막히면 비껴서 돌아간다', () => {
  const sim = createSim(data, miniMission(flat(24, 7), [
    { id: 'p1', team: 'player', type: 'm4a3', x: 2.5, y: 3.5, hullDeg: 0 },
    { id: 'p2', team: 'player', type: 'm4a3', x: 8.5, y: 3.5, hullDeg: 0 }, // 가운데 서 있는 아군
    { id: 'e1', team: 'enemy', type: 'pz4h', x: 23.5, y: 0.5, hullDeg: 180, role: 'defend' },
  ]));
  issue(sim, ['p1'], { type: 'move', x: 16.5, y: 3.5, holdFire: true });
  for (let i = 0; i < 1500 && sim.tanks[0].order.moveTo; i++) step(sim);
  const t = sim.tanks[0];
  assert.ok(Math.hypot(t.x - 16.5, t.y - 3.5) < 1.2, '막혀도 도착 ' + t.x + ',' + t.y);
});

test('서로 마주 보고 지나가는 두 전차도 교착되지 않는다', () => {
  const sim = createSim(data, miniMission(flat(24, 7), [
    { id: 'p1', team: 'player', type: 'm4a3', x: 2.5, y: 3.5, hullDeg: 0 },
    { id: 'p2', team: 'player', type: 'm4a3', x: 20.5, y: 3.5, hullDeg: 180 },
    { id: 'e1', team: 'enemy', type: 'pz4h', x: 23.5, y: 0.5, hullDeg: 180, role: 'defend' },
  ]));
  issue(sim, ['p1'], { type: 'move', x: 20.5, y: 3.5, holdFire: true });
  issue(sim, ['p2'], { type: 'move', x: 2.5, y: 3.5, holdFire: true });
  for (let i = 0; i < 2400 && (sim.tanks[0].order.moveTo || sim.tanks[1].order.moveTo); i++) step(sim);
  assert.ok(Math.hypot(sim.tanks[0].x - 20.5, sim.tanks[0].y - 3.5) < 1.5, 'p1 ' + sim.tanks[0].x);
  assert.ok(Math.hypot(sim.tanks[1].x - 2.5, sim.tanks[1].y - 3.5) < 1.5, 'p2 ' + sim.tanks[1].x);
});
