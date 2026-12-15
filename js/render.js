import { cellAt } from './grid.js';
import { hasLOS, sightRange } from './los.js';
import { dist } from './util.js';
import { t } from './text.js';

export const BASE = 20; // zoom 1 일 때 한 칸의 화면 픽셀(CSS px)
const NATION = { us: '#5f7040', uk: '#7a7348', de: '#6d6f72', su: '#566a4c' };
/** 아군 전차별 표시색(번호표, 고리, 이동선, 카드가 같은 색). 글자색은 바탕에 맞춰 */
export const TANK_COLORS = [
  { bg: '#2f8cff', fg: '#fff' },
  { bg: '#ffb020', fg: '#1a1a1a' },
  { bg: '#d94cff', fg: '#fff' },
  { bg: '#19d3c5', fg: '#10302d' },
  { bg: '#ff7ab8', fg: '#3a0d22' },
];
const LEVEL_COLORS = ['#8fa65f', '#a0b06a', '#b3b878', '#c6c088'];

function hash(x, y, k = 0) {
  let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 지형을 한 번만 그려 둔 그림 */
export function makeTerrain(grid, T = 32) {
  const cv = document.createElement('canvas');
  cv.width = grid.w * T;
  cv.height = grid.h * T;
  const c = cv.getContext('2d');
  const at = (x, y) => (x < 0 || y < 0 || x >= grid.w || y >= grid.h ? null : grid.cells[y * grid.w + x]);
  for (let y = 0; y < grid.h; y++) {
    for (let x = 0; x < grid.w; x++) {
      const cell = at(x, y);
      let base = LEVEL_COLORS[Math.min(3, cell.level)];
      if (cell.name === 'road') base = '#b9a272';
      if (cell.name === 'forest') base = '#6f8a4a';
      c.fillStyle = base;
      c.fillRect(x * T, y * T, T + 1, T + 1);
      const n = hash(x, y);
      c.fillStyle = 'rgba(0,0,0,' + (n * 0.05).toFixed(3) + ')';
      c.fillRect(x * T, y * T, T + 1, T + 1);
    }
  }
  // 언덕 경계: 낮은 쪽 아래를 어둡게, 높은 쪽 위를 밝게
  for (let y = 0; y < grid.h; y++) {
    for (let x = 0; x < grid.w; x++) {
      const cell = at(x, y);
      const s = at(x, y + 1);
      const e = at(x + 1, y);
      if (s && s.level < cell.level) { c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(x * T, (y + 1) * T - 5, T, 7); }
      if (s && s.level > cell.level) { c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(x * T, (y + 1) * T - 3, T, 3); }
      if (e && e.level < cell.level) { c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect((x + 1) * T - 4, y * T, 5, T); }
    }
  }
  // 도로 가장자리
  for (let y = 0; y < grid.h; y++) {
    for (let x = 0; x < grid.w; x++) {
      const cell = at(x, y);
      if (cell.name !== 'road') continue;
      const l = at(x - 1, y);
      const r = at(x + 1, y);
      c.fillStyle = 'rgba(80,60,30,0.25)';
      if (!l || l.name !== 'road') c.fillRect(x * T, y * T, 3, T);
      if (!r || r.name !== 'road') c.fillRect((x + 1) * T - 3, y * T, 3, T);
    }
  }
  // 나무 / 바위 / 건물
  for (let y = 0; y < grid.h; y++) {
    for (let x = 0; x < grid.w; x++) {
      const cell = at(x, y);
      if (cell.name === 'forest') {
        for (let k = 0; k < 3; k++) {
          const px = x * T + (0.2 + 0.6 * hash(x, y, k + 1)) * T;
          const py = y * T + (0.2 + 0.6 * hash(x, y, k + 7)) * T;
          const r = T * (0.2 + 0.1 * hash(x, y, k + 13));
          c.fillStyle = 'rgba(0,0,0,0.25)';
          c.beginPath(); c.arc(px + 3, py + 4, r, 0, 7); c.fill();
          c.fillStyle = hash(x, y, k + 21) > 0.5 ? '#2f5a2a' : '#3b6b31';
          c.beginPath(); c.arc(px, py, r, 0, 7); c.fill();
          c.fillStyle = 'rgba(255,255,255,0.12)';
          c.beginPath(); c.arc(px - r * 0.3, py - r * 0.3, r * 0.45, 0, 7); c.fill();
        }
      } else if (cell.name === 'rock') {
        c.fillStyle = 'rgba(0,0,0,0.3)';
        c.beginPath(); c.ellipse(x * T + T * 0.55, y * T + T * 0.65, T * 0.42, T * 0.3, 0, 0, 7); c.fill();
        c.fillStyle = '#8b8b88';
        c.beginPath(); c.ellipse(x * T + T * 0.5, y * T + T * 0.5, T * 0.4, T * 0.32, 0.4, 0, 7); c.fill();
        c.fillStyle = '#a9a9a4';
        c.beginPath(); c.ellipse(x * T + T * 0.42, y * T + T * 0.42, T * 0.2, T * 0.14, 0.4, 0, 7); c.fill();
      } else if (cell.name === 'building') {
        c.fillStyle = 'rgba(0,0,0,0.3)';
        c.fillRect(x * T + 5, y * T + 6, T, T);
        c.fillStyle = '#8a7e72';
        c.fillRect(x * T, y * T, T, T);
        c.fillStyle = '#a5594a';
        c.fillRect(x * T + 2, y * T + 2, T - 4, T - 4);
        c.fillStyle = 'rgba(255,255,255,0.15)';
        c.fillRect(x * T + 2, y * T + 2, T - 4, 4);
        c.strokeStyle = 'rgba(0,0,0,0.25)';
        c.strokeRect(x * T + 2.5, y * T + 2.5, T - 5, T - 5);
      }
    }
  }
  return cv;
}

export function makeView(sim, terrain) {
  const fog = document.createElement('canvas');
  fog.width = sim.grid.w;
  fog.height = sim.grid.h;
  return {
    sim, terrain, fog, fogCtx: fog.getContext('2d'),
    seen: new Uint8Array(sim.grid.w * sim.grid.h),
    lit: new Uint8Array(sim.grid.w * sim.grid.h),
    fogT: -1,
    effects: [], floaters: [],
    cam: { x: sim.mission.start ? sim.mission.start.x : sim.grid.w / 2, y: sim.mission.start ? sim.mission.start.y : sim.grid.h / 2, zoom: (sim.mission.start && sim.mission.start.zoom) || 1.4 },
    sel: new Set(), stroke: null,
    W: 390, H: 700, dpr: 1,
  };
}

export const scaleOf = (v) => BASE * v.cam.zoom;
export const toScreen = (v, wx, wy) => ({ x: (wx - v.cam.x) * scaleOf(v) + v.W / 2, y: (wy - v.cam.y) * scaleOf(v) + v.H / 2 });
export const toWorld = (v, sx, sy) => ({ x: (sx - v.W / 2) / scaleOf(v) + v.cam.x, y: (sy - v.H / 2) / scaleOf(v) + v.cam.y });

export function clampCam(v) {
  const g = v.sim.grid;
  v.cam.zoom = Math.min(3, Math.max(0.8, v.cam.zoom));
  // 지도 밖이 많이 보이지 않게(위 56px, 아래 카드 96px 여유)
  const s = scaleOf(v);
  const lim = (n, size, padA, padB) => {
    const lo = (size / 2 - padA) / s;
    const hi = n - (size / 2 - padB) / s;
    return lo > hi ? n / 2 : Math.min(hi, Math.max(lo, 0));
  };
  const lx = lim(g.w, v.W, 0, 0);
  const lyLo = (v.H / 2 - 56) / s;
  const lyHi = g.h - (v.H / 2 - 96) / s;
  const lxLo = (v.W / 2) / s;
  const lxHi = g.w - v.W / 2 / s;
  v.cam.x = lxLo > lxHi ? g.w / 2 : Math.min(lxHi, Math.max(lxLo, v.cam.x));
  v.cam.y = lyLo > lyHi ? g.h / 2 : Math.min(lyHi, Math.max(lyLo, v.cam.y));
  void lx;
}

function updateFog(v) {
  const { sim } = v;
  const g = sim.grid;
  v.lit.fill(0);
  for (const t of sim.tanks) {
    if (!t.alive || t.team !== 'player') continue;
    const r = sightRange(g, sim.rules, t);
    const x0 = Math.max(0, Math.floor(t.x - r));
    const x1 = Math.min(g.w - 1, Math.ceil(t.x + r));
    const y0 = Math.max(0, Math.floor(t.y - r));
    const y1 = Math.min(g.h - 1, Math.ceil(t.y + r));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const p = { x: x + 0.5, y: y + 0.5 };
        if (Math.hypot(p.x - t.x, p.y - t.y) > r) continue;
        if (hasLOS(g, t, p, sim.rules)) v.lit[y * g.w + x] = 1;
      }
    }
  }
  const img = v.fogCtx.createImageData(g.w, g.h);
  for (let i = 0; i < v.lit.length; i++) {
    if (v.lit[i]) v.seen[i] = 1;
    img.data[i * 4 + 0] = 10;
    img.data[i * 4 + 1] = 16;
    img.data[i * 4 + 2] = 24;
    img.data[i * 4 + 3] = v.lit[i] ? 0 : v.seen[i] ? 70 : 150;
  }
  v.fogCtx.putImageData(img, 0, 0);
}

export function consumeEvents(v) {
  const { sim } = v;
  for (const ev of sim.events) {
    const vis = sim.visible.player;
    const showA = vis.has(ev.from) || sim.tanks.find((t) => t.id === ev.from)?.team === 'player';
    const showB = vis.has(ev.to) || sim.tanks.find((t) => t.id === ev.to)?.team === 'player';
    if (!showA && !showB) continue;
    v.effects.push({ kind: 'tracer', x1: ev.x1, y1: ev.y1, x2: ev.x2, y2: ev.y2, age: 0, dur: 0.22 });
    v.effects.push({ kind: 'flash', x: ev.x1, y: ev.y1, age: 0, dur: 0.18 });
    if (ev.result === 'hit') {
      v.effects.push({ kind: 'spark', x: ev.x2, y: ev.y2, age: 0, dur: 0.35 });
      v.floaters.push({ x: ev.x2, y: ev.y2, text: '-' + ev.dmg, color: '#ff6a5a', age: 0, dur: 1.2 });
      if (ev.kill) v.effects.push({ kind: 'boom', x: ev.x2, y: ev.y2, age: 0, dur: 0.8 });
    } else if (ev.result === 'bounce') {
      v.effects.push({ kind: 'spark', x: ev.x2, y: ev.y2, age: 0, dur: 0.2 });
      v.floaters.push({ x: ev.x2, y: ev.y2, text: t('bounce'), color: '#d8dde6', age: 0, dur: 1.2 });
    } else {
      v.floaters.push({ x: ev.x2 + 0.3, y: ev.y2, text: t('miss'), color: '#c8d0dc', age: 0, dur: 1 });
    }
  }
  sim.events.length = 0;
}

function dashLine(c, pts) {
  c.beginPath();
  c.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
  c.stroke();
}

function drawTank(c, t, s, p, opts) {
  const kind = t.spec.class;
  const L = (kind === 'heavy' ? 1.05 : kind === 'light' ? 0.8 : 0.92) * s;
  const Wd = L * 0.68;
  c.save();
  c.translate(p.x, p.y);
  c.globalAlpha = opts.alpha;
  if (!t.alive) {
    c.rotate(t.hull);
    c.fillStyle = '#2b2b2b';
    c.fillRect(-L / 2, -Wd / 2, L, Wd);
    c.fillStyle = '#444';
    c.beginPath(); c.arc(0, 0, Wd * 0.3, 0, 7); c.fill();
    c.restore();
    return;
  }
  // 소속 고리
  c.strokeStyle = t.team === 'player' ? (t.color ? t.color.bg : '#4aa8ff') : 'rgba(255,90,70,0.9)';
  c.lineWidth = 2;
  c.beginPath(); c.arc(0, 0, L * 0.72, 0, 7); c.stroke();
  c.rotate(t.hull);
  c.fillStyle = 'rgba(0,0,0,0.3)';
  c.fillRect(-L / 2 + 3, -Wd / 2 + 4, L, Wd);
  c.fillStyle = '#26292a';
  c.fillRect(-L / 2, -Wd / 2, L, Wd * 0.26);
  c.fillRect(-L / 2, Wd / 2 - Wd * 0.26, L, Wd * 0.26);
  c.fillStyle = NATION[t.spec.nation] || '#667';
  c.fillRect(-L / 2 + 1, -Wd * 0.34, L - 2, Wd * 0.68);
  c.fillStyle = 'rgba(255,255,255,0.22)'; // 정면 표시
  c.beginPath(); c.moveTo(L / 2, 0); c.lineTo(L / 2 - L * 0.22, -Wd * 0.3); c.lineTo(L / 2 - L * 0.22, Wd * 0.3); c.closePath(); c.fill();
  c.rotate(t.tur - t.hull);
  const bl = Math.min(0.95, 0.5 + t.spec.gun.range * 0.025) * s * 0.8;
  c.fillStyle = '#1d2020';
  c.fillRect(0, -s * 0.045, bl, s * 0.09);
  c.fillStyle = NATION[t.spec.nation] || '#667';
  c.beginPath(); c.arc(0, 0, Wd * 0.34, 0, 7); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 1; c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.2)';
  c.beginPath(); c.arc(-Wd * 0.08, -Wd * 0.08, Wd * 0.15, 0, 7); c.fill();
  c.restore();
}

export function draw(v, ctx, realDt) {
  const { sim } = v;
  const s = scaleOf(v);
  clampCam(v);
  if (performance.now() - v.fogT > 200) { updateFog(v); v.fogT = performance.now(); }
  ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  ctx.fillStyle = '#121a22';
  ctx.fillRect(0, 0, v.W, v.H);
  const o = toScreen(v, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(v.terrain, o.x, o.y, sim.grid.w * s, sim.grid.h * s);
  ctx.drawImage(v.fog, o.x, o.y, sim.grid.w * s, sim.grid.h * s);

  const tileSeen = (x, y) => v.seen[Math.floor(y) * sim.grid.w + Math.floor(x)] === 1;
  const sc = (x, y) => toScreen(v, x, y);

  // 선택 전차: 사거리 원
  for (const id of v.sel) {
    const t = sim.tanks.find((q) => q.id === id);
    if (!t || !t.alive) continue;
    const p = sc(t.x, t.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, t.spec.gun.range * s, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
  }
  // 명령선
  for (const t of sim.tanks) {
    if (!t.alive || t.team !== 'player') continue;
    const p = sc(t.x, t.y);
    if (t.path.length) {
      const pts = [p, ...t.path.map((w) => sc(w.x, w.y))];
      ctx.strokeStyle = t.color ? t.color.bg : '#6ec8ff';
      ctx.globalAlpha = t.autoPath ? 0.6 : 0.95;
      ctx.lineWidth = v.sel.has(t.id) ? 3.5 : 2.5;
      ctx.setLineDash(t.order.reverse && !t.autoPath ? [2, 7] : t.autoPath ? [14, 6] : [8, 6]);
      if (t.order.reverse && !t.autoPath) ctx.lineCap = 'round';
      dashLine(ctx, pts);
      ctx.setLineDash([]);
      ctx.lineCap = 'butt';
      ctx.globalAlpha = 1;
      if (t.order.moveTo) {
        const d = sc(t.order.moveTo.x, t.order.moveTo.y);
        ctx.fillStyle = ctx.strokeStyle;
        ctx.beginPath(); ctx.arc(d.x, d.y, 5, 0, 7); ctx.fill();
      }
    }
    if (t.target) {
      const vis = sim.visible.player.has(t.target.id);
      const tp = vis ? t.target : sim.known.player[t.target.id];
      if (tp) {
        const q = sc(tp.x, tp.y);
        ctx.strokeStyle = 'rgba(255,80,70,0.85)';
        ctx.lineWidth = 2;
        ctx.setLineDash([3, 5]);
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(q.x, q.y, s * 0.6, 0, 7); ctx.stroke();
      }
    }
  }
  // 지금 그리는 선
  if (v.stroke && v.stroke.length > 1) {
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    v.stroke.forEach((q, i) => { const a = sc(q.x, q.y); if (i) ctx.lineTo(a.x, a.y); else ctx.moveTo(a.x, a.y); });
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
  // 전차: 잔해 -> 적 -> 아군
  const order = [...sim.tanks].sort((a, b) => (a.alive === b.alive ? (a.team === 'enemy' ? -1 : 1) : a.alive ? 1 : -1));
  for (const t of order) {
    const p = sc(t.x, t.y);
    if (p.x < -40 || p.y < -40 || p.x > v.W + 40 || p.y > v.H + 40) continue;
    if (!t.alive) {
      if (t.team === 'player' || tileSeen(t.x, t.y)) drawTank(ctx, t, s, p, { alpha: 0.9 });
      continue;
    }
    let alpha = 1;
    let ghost = null;
    if (t.team === 'enemy' && !sim.visible.player.has(t.id)) {
      const k = sim.known.player[t.id];
      if (!k) continue;
      ghost = k;
      alpha = 0.35;
    }
    if (ghost) {
      const g = sc(ghost.x, ghost.y);
      drawTank(ctx, { ...t, x: ghost.x, y: ghost.y, hull: ghost.hull, tur: ghost.hull }, s, g, { alpha });
      ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('?', g.x, g.y + 5);
      continue;
    }
    drawTank(ctx, t, s, p, { alpha });
    // 체력/재장전
    const bw = s * 0.95;
    const by = p.y + s * 0.62;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(p.x - bw / 2, by, bw, 4);
    const f = t.hp / t.spec.hp;
    ctx.fillStyle = f > 0.5 ? '#6fd36a' : f > 0.25 ? '#e6c34a' : '#e5584a';
    ctx.fillRect(p.x - bw / 2, by, bw * f, 4);
    if (t.reload > 0) {
      const rf = 1 - t.reload / (60 / t.spec.gun.rateOfFire);
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(p.x - bw / 2, by + 5, bw, 3);
      ctx.fillStyle = '#ffd24a';
      ctx.fillRect(p.x - bw / 2, by + 5, bw * rf, 3);
    }
    // 이름표
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = t.team === 'player' ? (t.color ? t.color.bg : '#2878c8') : 'rgba(200,60,50,0.95)';
    ctx.beginPath(); ctx.arc(p.x, p.y - s * 0.78, 9, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = t.team === 'player' && t.color ? t.color.fg : '#fff';
    ctx.fillText(t.label, p.x, p.y - s * 0.78 + 4);
    if (v.sel.has(t.id)) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.arc(p.x, p.y, s * 0.78, 0, 7); ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  // 효과
  for (const e of v.effects) {
    e.age += realDt;
    const k = e.age / e.dur;
    if (e.kind === 'tracer') {
      const a = sc(e.x1, e.y1);
      const b = sc(e.x2, e.y2);
      const hx = a.x + (b.x - a.x) * Math.min(1, k * 1.6);
      const hy = a.y + (b.y - a.y) * Math.min(1, k * 1.6);
      ctx.strokeStyle = 'rgba(255,230,140,' + (1 - k).toFixed(2) + ')';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(hx - (b.x - a.x) * 0.08, hy - (b.y - a.y) * 0.08); ctx.lineTo(hx, hy); ctx.stroke();
    } else if (e.kind === 'flash') {
      const a = sc(e.x, e.y);
      ctx.fillStyle = 'rgba(255,220,120,' + (1 - k).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(a.x, a.y, s * 0.5 * (1 - k * 0.4), 0, 7); ctx.fill();
    } else if (e.kind === 'spark') {
      const a = sc(e.x, e.y);
      ctx.fillStyle = 'rgba(255,170,80,' + (1 - k).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(a.x, a.y, s * (0.25 + k * 0.5), 0, 7); ctx.fill();
    } else if (e.kind === 'boom') {
      const a = sc(e.x, e.y);
      ctx.fillStyle = 'rgba(255,120,40,' + (0.9 * (1 - k)).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(a.x, a.y, s * (0.5 + k * 1.3), 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(40,40,40,' + (0.6 * (1 - k)).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(a.x, a.y - k * s, s * (0.4 + k * 0.8), 0, 7); ctx.fill();
    }
  }
  v.effects = v.effects.filter((e) => e.age < e.dur);
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  for (const f of v.floaters) {
    f.age += realDt;
    const k = f.age / f.dur;
    const a = sc(f.x, f.y);
    ctx.globalAlpha = Math.max(0, 1 - k);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillText(f.text, a.x + 1, a.y - s * 0.9 - k * 26 + 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, a.x, a.y - s * 0.9 - k * 26);
    ctx.globalAlpha = 1;
  }
  v.floaters = v.floaters.filter((f) => f.age < f.dur);
}

/** 화면 좌표 근처의 전차 찾기. 보이는 적 > 아군 > 모르는 곳의 적(마지막 위치) */
export function pickTank(v, sx, sy, enemiesOnly = false) {
  const { sim } = v;
  const w = toWorld(v, sx, sy);
  const rad = Math.max(0.75, 20 / scaleOf(v));
  let best = null;
  let bd = 1e9;
  for (const t of sim.tanks) {
    if (!t.alive) continue;
    if (enemiesOnly && t.team !== 'enemy') continue;
    let pos = t;
    if (t.team === 'enemy' && !sim.visible.player.has(t.id)) {
      pos = sim.known.player[t.id];
      if (!pos) continue;
    }
    const d = dist(pos, w);
    if (d < rad && d < bd) {
      bd = d;
      best = t;
    }
  }
  return best;
}

export { cellAt };
