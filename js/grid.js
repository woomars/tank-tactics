/** 지도: 글자 격자 -> 칸 정보. 숫자 1~9 = 그 높이의 맨땅(언덕). */
export function parseGrid(rows, terrain) {
  const h = rows.length;
  const w = rows[0].length;
  const cells = new Array(w * h);
  for (let y = 0; y < h; y++) {
    if (rows[y].length !== w) throw new Error('지도 ' + y + '행 길이가 다릅니다');
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x];
      let level = 0;
      let def;
      if (ch >= '1' && ch <= '9') {
        level = Number(ch);
        def = terrain['.'];
      } else def = terrain[ch];
      if (!def) throw new Error('알 수 없는 지형 글자 "' + ch + '" (' + x + ',' + y + ')');
      cells[y * w + x] = { ch, level, name: def.name, speed: def.speed, cost: def.cost, blocks: !!def.blocks, blockHeight: def.blockHeight || 0 };
    }
  }
  return { w, h, cells };
}
export function cellAt(g, x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  if (ix < 0 || iy < 0 || ix >= g.w || iy >= g.h) return null;
  return g.cells[iy * g.w + ix];
}
export function passableCell(g, ix, iy) {
  if (ix < 0 || iy < 0 || ix >= g.w || iy >= g.h) return false;
  return !g.cells[iy * g.w + ix].blocks;
}
/** 점이 막힌 칸이면 가까운 통과 가능 칸 중심으로 */
export function nearestPassable(g, x, y) {
  if (passableCell(g, Math.floor(x), Math.floor(y))) return { x, y };
  for (let r = 1; r <= 5; r++) {
    let best = null;
    let bd = 1e9;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const ix = Math.floor(x) + dx;
        const iy = Math.floor(y) + dy;
        if (!passableCell(g, ix, iy)) continue;
        const d = Math.hypot(ix + 0.5 - x, iy + 0.5 - y);
        if (d < bd) {
          bd = d;
          best = { x: ix + 0.5, y: iy + 0.5 };
        }
      }
    }
    if (best) return best;
  }
  return null;
}
