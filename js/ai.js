import { dist } from './util.js';
import { hasLOS } from './los.js';
import { byId, visibleEnemies, setMove, clearMove } from './orders.js';

/** 적(enemy) 전차의 생각. 플레이어와 같은 시야 정보만 쓴다(속임수 없음). */
export function aiThink(sim) {
  const ai = sim.rules.ai;
  for (const t of sim.tanks) {
    if (!t.alive || t.team !== 'enemy') continue;
    const vis = visibleEnemies(sim, 'enemy');
    const range = t.spec.gun.range;
    const lowHp = t.hp / t.spec.hp < ai.retreatHpFrac;

    // 보이는 적 중 가깝고 약한 적을 고른다
    let target = null;
    let best = 1e9;
    for (const e of vis) {
      const d = dist(t, e);
      const score = d * (0.5 + e.hp / e.spec.hp);
      if (score < best) {
        best = score;
        target = e;
      }
    }

    if (target) {
      t.aiIdle = 0;
      if (lowHp) {
        t.order.attack = target.id;
        if (dist(t, t.spawn) > 2 && !t.order.moveTo) setMove(sim, t, t.spawn.x, t.spawn.y, false);
        continue;
      }
      const d = dist(t, target);
      if (t.role === 'defend' && d > range + ai.leash) {
        t.order.attack = null;
      } else {
        t.order.attack = target.id;
        // 공격하러 나서면 제자리 이동 목표는 풀어 준다(접근은 자동)
        if (t.order.moveTo && t.role !== 'patrol') clearMove(t);
        if (t.order.moveTo && t.role === 'patrol') clearMove(t);
      }
      continue;
    }

    // 보이는 적이 없다
    const cur = t.order.attack != null ? byId(sim, t.order.attack) : null;
    if (cur && cur.alive && sim.known.enemy[cur.id]) continue; // 마지막 위치로 추격 중
    t.order.attack = null;
    if (t.order.moveTo) continue;
    if (t.role === 'patrol' && t.patrol && t.patrol.length > 1) {
      t.patrolIdx = ((t.patrolIdx || 0) + 1) % t.patrol.length;
      const p = t.patrol[t.patrolIdx];
      setMove(sim, t, p.x, p.y, false);
    } else if (dist(t, t.post) > ai.arriveDist) {
      setMove(sim, t, t.post.x, t.post.y, false);
    }
  }
}

export { hasLOS };
