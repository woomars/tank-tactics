import { loadData } from './data.js';
import { createSim, step } from './sim.js';
import { issue, orderText } from './orders.js';
import { TANK_COLORS, makeTerrain, makeView, draw, consumeEvents, pickTank, toWorld, toScreen, scaleOf, clampCam } from './render.js';
import { t, initLang, setLang, getLang, LANGS, LANG_LABEL, loc } from './text.js';
import { LANG_FLAGS } from './flags.js';

const $ = (id) => document.getElementById(id);
const canvas = $('c');
const ctx = canvas.getContext('2d');

function showError(e) {
  const o = $('overlay');
  o.hidden = false;
  o.innerHTML = '<div class="box"><h2>' + t('loadError') + '</h2><p style="white-space:pre-wrap"></p></div>';
  o.querySelector('p').textContent = String(e.message || e);
}

let data;
let sim;
let view;
let running = false;
let speedMul = 1; // 1~5배속
const holdFire = false; // 이동만(사격 안 함): 화면 버튼은 뺐다(엔진은 지원)
let acc = 0;
let ended = false;
let pending = null; // 후진 선택을 기다리는 이동 명령

function newGame() {
  const mission = data.missions.missions[0];
  sim = createSim(data, mission);
  let pi = 1;
  let ei = 0;
  for (const tk of sim.tanks) {
    if (tk.team === 'player') { tk.color = TANK_COLORS[(pi - 1) % TANK_COLORS.length]; tk.label = String(pi++); } else tk.label = String.fromCharCode(65 + ei++);
  }
  view = makeView(sim, makeTerrain(sim.grid));
  resize();
  running = false;
  ended = false;
  acc = 0;
  pending = null;
  $('pop').hidden = true;
  syncButtons();
  cardSig = '';
  buildCards();
  if (!/[?&]lang=/.test(location.search)) showHelp(); // 허브 스크린샷 도구는 ?lang= 로 열어 첫 화면을 찍는다
}

function resize() {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const W = window.innerWidth;
  const H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  if (view) { view.W = W; view.H = H; view.dpr = dpr; }
}
window.addEventListener('resize', resize);

function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('show'), 1600);
}

function langButtons() {
  return '<div class="langs">' + LANGS.map((l) => '<button type="button" data-lang="' + l + '" aria-label="' + LANG_LABEL[l] + '" title="' + LANG_LABEL[l] + '" aria-pressed="' + (l === getLang()) + '">' + LANG_FLAGS[l] + '</button>').join('') + '</div>';
}
function showHelp() {
  const o = $('overlay');
  o.hidden = false;
  o.innerHTML = '<div class="box">' + langButtons() + '<h2>' + t('help') + '</h2><p><b>' + loc(sim.mission.name) + '</b> — ' + loc(sim.mission.goalText) + '</p><ul>' +
    [1, 2, 3, 4, 5, 6].map((i) => '<li>' + t('h' + i) + '</li>').join('') + '</ul><button class="go" id="oK">' + t('start') + '</button></div>';
  $('oK').onclick = () => { o.hidden = true; };
  o.querySelectorAll('.langs button').forEach((b) => { b.onclick = () => { setLang(b.dataset.lang); applyLang(); showHelp(); }; });
}

function showResult() {
  const o = $('overlay');
  o.hidden = false;
  const st = sim.stats;
  const pct = st.shots ? Math.round((st.hits / st.shots) * 100) : 0;
  o.innerHTML = '<div class="box"><h2>' + (sim.result === 'win' ? t('win') : t('lose')) + '</h2><p>' + t('resultTime', { s: sim.time.toFixed(0) }) +
    '<br>' + t('resultKills', { k: st.killed, l: st.lost }) + '<br>' + t('resultShots', { n: st.shots, h: st.hits, p: pct }) + '</p><button class="go" id="oR">' + t('retry') + '</button></div>';
  $('oR').onclick = () => newGame();
}

/** 언어가 정해지거나 바뀔 때: 문서 언어·제목·앱 이름·설치용 manifest·고정 버튼 글자 */
function applyLang() {
  const l = getLang();
  document.documentElement.lang = l;
  document.title = t('appTitle');
  for (const n of ['apple-mobile-web-app-title', 'application-name']) {
    const el = document.querySelector('meta[name="' + n + '"]');
    if (el) el.content = t('appName');
  }
  const mf = document.querySelector('link[rel="manifest"]');
  if (mf) mf.href = l === 'ko' ? 'manifest.webmanifest' : 'manifest.' + l + '.webmanifest';
  $('pFwd').textContent = t('fwd');
  $('pRev').textContent = t('rev');
  cardSig = '';
  if (view) buildCards();
  syncButtons();
}

function syncButtons() {
  $('bRun').textContent = running ? '⏸ ' + t('pause') : '▶ ' + t('run');
  $('bSpeed').textContent = 'x' + speedMul;
  $('bSpeed').classList.toggle('on', speedMul > 1);
  $('hint').textContent = running ? t('hintRunning') : t('hintPaused');
}

function setRunning(r) {
  if (ended) return;
  cancelPending();
  running = r;
  syncButtons();
}

// ---- 하단 카드: 누르면 한 대, 옆으로 그으면 그은 만큼 ----
let cardSig = '';
function buildCards() {
  const mine = sim.tanks.filter((x) => x.team === 'player');
  const sig = mine.map((x) => [x.id, Math.ceil(x.hp), x.alive, view.sel.has(x.id), orderText(sim, x), x.reload > 0 ? Math.round((1 - x.reload / (60 / x.spec.gun.rateOfFire)) * 10) : 10].join(':')).join('|');
  if (sig === cardSig) return;
  cardSig = sig;
  $('cards').innerHTML = mine.map((x) => {
    const rl = x.reload > 0 ? 1 - x.reload / (60 / x.spec.gun.rateOfFire) : 1;
    return '<div class="card' + (view.sel.has(x.id) ? ' sel' : '') + (x.alive ? '' : ' dead') + '" data-id="' + x.id + '"><span class="n" style="background:' + x.color.bg + ';color:' + x.color.fg + '">' + x.label + '</span><b>' + loc(x.spec.name).replace(/\s*\(.*\)/, '') +
      '</b><div class="bar"><i style="width:' + Math.round((x.hp / x.spec.hp) * 100) + '%"></i></div><div class="bar rl"><i style="width:' + Math.round(rl * 100) + '%"></i></div><div class="o">' + orderText(sim, x) + '</div></div>';
  }).join('');
}
const cardIds = () => sim.tanks.filter((x) => x.team === 'player').map((x) => x.id);
const cardIdAt = (x, y) => {
  const el = document.elementFromPoint(x, y);
  const c = el && el.closest && el.closest('.card');
  return c ? c.dataset.id : null;
};
let lastTap = { id: null, t: 0 };
let cardDrag = null;
$('cards').addEventListener('pointerdown', (e) => {
  const id = cardIdAt(e.clientX, e.clientY);
  if (!id) return;
  if (running) { setRunning(false); return; }
  cancelPending();
  $('cards').setPointerCapture(e.pointerId);
  const wasOnly = view.sel.size === 1 && view.sel.has(id);
  cardDrag = { start: id, wasOnly, moved: false, x: e.clientX };
  const tk = sim.tanks.find((q) => q.id === id);
  view.sel = new Set(tk && tk.alive ? [id] : []);
  buildCards();
});
$('cards').addEventListener('pointermove', (e) => {
  if (!cardDrag) return;
  if (Math.abs(e.clientX - cardDrag.x) > 8) cardDrag.moved = true;
  const id = cardIdAt(e.clientX, e.clientY);
  if (!id) return;
  const ids = cardIds();
  const a = ids.indexOf(cardDrag.start);
  const b = ids.indexOf(id);
  const sel = new Set();
  for (let i = Math.min(a, b); i <= Math.max(a, b); i++) {
    const tk = sim.tanks.find((q) => q.id === ids[i]);
    if (tk && tk.alive) sel.add(ids[i]);
  }
  view.sel = sel;
  buildCards();
});
function endCardDrag() {
  if (!cardDrag) return;
  if (!cardDrag.moved) {
    const id = cardDrag.start;
    if (lastTap.id === id && performance.now() - lastTap.t < 400) { // 더블 탭 = 명령 취소
      issue(sim, [id], { type: 'stop' });
      view.sel = new Set([id]);
      lastTap = { id: null, t: 0 };
      toast(t('stopped'));
    } else {
      lastTap = { id, t: performance.now() };
      if (cardDrag.wasOnly) view.sel.clear();
    }
    buildCards();
  }
  cardDrag = null;
}
$('cards').addEventListener('pointerup', endCardDrag);
$('cards').addEventListener('pointercancel', endCardDrag);

$('bRun').onclick = () => setRunning(!running);
$('bSpeed').onclick = () => { speedMul = speedMul >= 5 ? 1 : speedMul + 1; syncButtons(); };

// ---- 이동 명령 확정(후진 선택창) ----
function visibleEnemyCount() { return sim.visible.player.size; }
function cancelPending() { pending = null; $('pop').hidden = true; }
function commitMove(cmd, reverse) {
  const ids = [...view.sel];
  if (!issue(sim, ids, { type: 'move', ...cmd, reverse, holdFire })) toast(t('cantGo'));
  buildCards();
}
/** 선택한 전차 중 하나라도 첫 이동 방향이 차체 뒤쪽(100도 넘게 돌아야 함)이면 후진 후보 */
function backwardMove(cmd) {
  for (const id of view.sel) {
    const tk = sim.tanks.find((q) => q.id === id);
    if (!tk || !tk.alive) continue;
    let tgt = cmd.points ? cmd.points[0] : { x: cmd.x, y: cmd.y };
    if (cmd.points && Math.hypot(tgt.x - tk.x, tgt.y - tk.y) < 1.5) tgt = cmd.points[1];
    const ang = Math.atan2(tgt.y - tk.y, tgt.x - tk.x);
    let d = Math.abs(ang - tk.hull) % (Math.PI * 2);
    if (d > Math.PI) d = Math.PI * 2 - d;
    if (d > (100 * Math.PI) / 180) return true;
  }
  return false;
}
function askMove(cmd, sx, sy) {
  if (!visibleEnemyCount() || !backwardMove(cmd)) return commitMove(cmd, false);
  pending = cmd;
  const pop = $('pop');
  pop.hidden = false;
  pop.style.left = Math.min(window.innerWidth - 110, Math.max(110, sx)) + 'px';
  pop.style.top = Math.max(70, sy) + 'px';
}
$('pFwd').onclick = () => { const c = pending; cancelPending(); if (c) commitMove(c, false); };
$('pRev').onclick = () => { const c = pending; cancelPending(); if (c) commitMove(c, true); };

// ---- 지도 입력 ----
const ptrs = new Map();
let gesture = null;
canvas.addEventListener('pointerdown', (e) => {
  if (pending) { cancelPending(); return; }
  canvas.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
  if (ptrs.size === 1) {
    gesture = { moved: false, pinch: false, draw: !running && view.sel.size > 0 && !ended, pts: [] };
  } else if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()];
    view.stroke = null;
    gesture = { moved: true, pinch: true, d0: Math.hypot(a.x - b.x, a.y - b.y), z0: view.cam.zoom, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
  }
});
canvas.addEventListener('pointermove', (e) => {
  const p = ptrs.get(e.pointerId);
  if (!p || !gesture) return;
  const dx = e.clientX - p.x;
  const dy = e.clientY - p.y;
  p.x = e.clientX;
  p.y = e.clientY;
  if (gesture.pinch && ptrs.size >= 2) {
    const [a, b] = [...ptrs.values()];
    view.cam.zoom = gesture.z0 * (Math.hypot(a.x - b.x, a.y - b.y) / gesture.d0);
    const ncx = (a.x + b.x) / 2;
    const ncy = (a.y + b.y) / 2;
    const s = scaleOf(view);
    view.cam.x -= (ncx - gesture.cx) / s;
    view.cam.y -= (ncy - gesture.cy) / s;
    gesture.cx = ncx;
    gesture.cy = ncy;
    clampCam(view);
    return;
  }
  if (!gesture.moved && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 9) return;
  if (gesture.draw) {
    if (!gesture.moved) {
      gesture.moved = true;
      const w0 = toWorld(view, p.sx, p.sy);
      gesture.pts = [w0];
    }
    const w = toWorld(view, e.clientX, e.clientY);
    const last = gesture.pts[gesture.pts.length - 1];
    if (Math.hypot(w.x - last.x, w.y - last.y) > 0.3) gesture.pts.push(w);
    view.stroke = gesture.pts;
    return;
  }
  gesture.moved = true;
  const s = scaleOf(view);
  view.cam.x -= dx / s;
  view.cam.y -= dy / s;
  clampCam(view);
});
/** 그린 선을 2칸 간격으로 줄이고 끝점은 반드시 남긴다 */
function simplify(pts) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const l = out[out.length - 1];
    if (Math.hypot(pts[i].x - l.x, pts[i].y - l.y) >= 2) out.push(pts[i]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}
function endPtr(e) {
  const p = ptrs.get(e.pointerId);
  ptrs.delete(e.pointerId);
  if (!p || !gesture) return;
  if (ptrs.size === 0) {
    const g = gesture;
    gesture = null;
    view.stroke = null;
    if (e.type !== 'pointerup') return;
    if (g.draw && g.moved && g.pts.length > 1) {
      const pts = simplify(g.pts);
      const end = toScreen(view, pts[pts.length - 1].x, pts[pts.length - 1].y);
      if (pts.length > 1) askMove({ points: pts }, end.x, end.y);
    } else if (!g.moved) onTap(e.clientX, e.clientY);
  }
}
canvas.addEventListener('pointerup', endPtr);
canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); view.cam.zoom *= e.deltaY < 0 ? 1.1 : 0.9; clampCam(view); }, { passive: false });

function onTap(sx, sy) {
  if (ended) return;
  if (running) { setRunning(false); return; }
  const hit = pickTank(view, sx, sy, true); // 지도에서는 적만 고른다(아군 선택은 하단 카드)
  if (!view.sel.size) return toast(t('pickFirst'));
  const ids = [...view.sel];
  if (hit) {
    if (!sim.visible.player.has(hit.id) && !sim.known.player[hit.id]) return toast(t('unknownEnemy'));
    issue(sim, ids, { type: 'attack', target: hit.id }); // 공격 목표를 이 적으로 바꾼다
    buildCards();
  } else {
    const w = toWorld(view, sx, sy);
    askMove({ x: w.x, y: w.y }, sx, sy);
  }
}

// ---- 루프 ----
let last = performance.now();
function frame(now) {
  const rdt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (sim && view) {
    if (running && !ended) {
      acc += rdt * speedMul;
      const dt = sim.rules.dt;
      let n = 0;
      while (acc >= dt && n++ < 8) {
        step(sim);
        acc -= dt;
        if (sim.result) break;
      }
      if (sim.result) {
        ended = true;
        running = false;
        syncButtons();
        setTimeout(showResult, 1200);
      }
    }
    consumeEvents(view);
    draw(view, ctx, rdt);
    buildCards();
  }
  requestAnimationFrame(frame);
}

initLang();
applyLang();
loadData().then((d) => { data = d; newGame(); requestAnimationFrame(frame); }).catch(showError);
window.__tt = { get sim() { return sim; }, get view() { return view; } };
