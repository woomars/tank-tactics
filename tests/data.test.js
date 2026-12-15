import test from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../js/data.js';
import { loadAll } from './helpers.js';
import { parseGrid, passableCell } from '../js/grid.js';
import { findPath } from '../js/path.js';

test('데이터 JSON 검사 통과', () => {
  assert.deepEqual(validate(loadAll()), []);
});
test('값이 빠지면 오류', () => {
  const d = loadAll();
  delete d.tanks.tanks[0].armor.rear;
  assert.ok(validate(d).some((e) => e.includes('armor.rear')));
});
test('미션: 모든 전차가 통과 가능 칸에 있고 서로 길이 이어진다', () => {
  const d = loadAll();
  for (const m of d.missions.missions) {
    const g = parseGrid(m.map, d.rules.terrain);
    for (const u of m.units) assert.ok(passableCell(g, Math.floor(u.x), Math.floor(u.y)), u.id + ' 위치');
    const p = m.units.find((u) => u.team === 'player');
    for (const e of m.units.filter((u) => u.team === 'enemy')) {
      assert.ok(findPath(g, d.rules, p.x, p.y, { x: e.x, y: e.y }), e.id + ' 까지 길');
    }
  }
});
