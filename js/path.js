import { passableCell } from './grid.js';

const DIRS = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
];

class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(item, key) {
    const a = this.a;
    a.push({ item, key });
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].key <= a[i].key) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        let l = i * 2 + 1;
        let r = l + 1;
        let m = i;
        if (l < a.length && a[l].key < a[m].key) m = l;
        if (r < a.length && a[r].key < a[m].key) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top.item;
  }
}

/**
 * 격자 길찾기(A*). goal = {x,y}(목표 칸) 또는 {pred(x,y)}(조건을 만족하는 가장 가까운 칸).
 * 돌려주는 값: 칸 중심 좌표 배열(시작 칸 제외). 이미 도착이면 []. 길 없으면 null.
 */
export function findPath(g, rules, sx, sy, goal) {
  const W = g.w;
  const six = Math.floor(sx);
  const siy = Math.floor(sy);
  const hasPoint = goal.pred === undefined;
  const gx = hasPoint ? Math.floor(goal.x) : -1;
  const gy = hasPoint ? Math.floor(goal.y) : -1;
  const isGoal = hasPoint ? (x, y) => x === gx && y === gy : (x, y) => goal.pred(x + 0.5, y + 0.5);
  if (isGoal(six, siy)) return [];
  if (hasPoint && !passableCell(g, gx, gy)) return null;
  const h = hasPoint ? (x, y) => Math.hypot(x - gx, y - gy) * 0.7 : () => 0;
  const gs = new Float64Array(g.w * g.h).fill(Infinity);
  const from = new Int32Array(g.w * g.h).fill(-1);
  const closed = new Uint8Array(g.w * g.h);
  const open = new Heap();
  const s = siy * W + six;
  gs[s] = 0;
  open.push(s, h(six, siy));
  while (open.size) {
    const cur = open.pop();
    if (closed[cur]) continue;
    closed[cur] = 1;
    const cx = cur % W;
    const cy = (cur - cx) / W;
    if (isGoal(cx, cy)) {
      const out = [];
      for (let n = cur; n !== s; n = from[n]) out.push({ x: (n % W) + 0.5, y: Math.floor(n / W) + 0.5 });
      out.reverse();
      if (hasPoint && out.length) {
        out[out.length - 1] = { x: goal.x, y: goal.y };
      }
      return out;
    }
    const cc = g.cells[cur];
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (!passableCell(g, nx, ny)) continue;
      if (dx !== 0 && dy !== 0 && (!passableCell(g, cx + dx, cy) || !passableCell(g, cx, cy + dy))) continue;
      const ni = ny * W + nx;
      if (closed[ni]) continue;
      const nc = g.cells[ni];
      const step = nc.cost * (dx !== 0 && dy !== 0 ? 1.4142 : 1) + Math.max(0, nc.level - cc.level) * rules.climbCost;
      const ng = gs[cur] + step;
      if (ng < gs[ni]) {
        gs[ni] = ng;
        from[ni] = cur;
        open.push(ni, ng + h(nx, ny));
      }
    }
  }
  return null;
}
