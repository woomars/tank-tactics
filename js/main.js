import { loadData } from './data.js';
import { createSim, step } from './sim.js';
import { issue, orderText } from './orders.js';
import { makeTerrain, makeView, draw, consumeEvents, pickTank, toWorld, scaleOf, clampCam } from './render.js';
import { t } from './text.js';

const $ = (id) => document.getElementById(id);
const canvas = $('c');
const ctx = canvas.getContext('2d');

function showError(e) {
  const o = $('overlay');
  o.hidden = false;
  o.innerHTML = '<div class="box"><h2>불러오기 오류</h2><p style="white-space:pre-wrap"></p></div>';
  o.querySelector('p').textContent = String(e.message || e);
}

let data;
let sim;
let view;
let running = false;
let fast = false;
let reverseOnce = false;
let acc = 0;
let ended = false;

function newGame() {
  const mission = data.missions.missions[0];
  sim = createSim(data, mission);
  let pi = 1;
  let ei = 0;
  for (const tk of sim.tanks) tk.label = tk.team === 'player' ? String(pi++) : String.fromCharCode(65 + ei++);
  const terrain = makeTerrain(sim.grid);
  view = makeView(sim, terrain);
  resize();
  running = false;
  ended = false;
  acc = 0;
  reverseOnce = false;
  syncButtons();
  buildCards();
  showHelp();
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
  toast.t = setTimeout(() => el.classList.remove('show'), 1500);
}

function showHelp() {
  const o = $('overlay');
  o.hidden = false;
  o.innerHTML = '<div class="box"><h2>' + t('help') + ' — ' + sim.mission.name + '</h2><p>' + sim.mission.goalText + '</p><ul>' +
    t('helpLines').map((l) => '<li>' + l + '</li>').join('') + '</ul><button id="oK">' + t('start') + '</button></div>';
  $('oK').onclick = () => { o.hidden = true; };
}

function showResult() {
  const o = $('overlay');
  o.hidden = false;
  const st = sim.stats;
  const acc2 = st.shots ? Math.round((st.hits / st.shots) * 100) : 0;
  o.innerHTML = '<div class="box"><h2>' + (sim.result === 'win' ? t('win') : t('lose')) + '</h2><p>걸린 시간 ' + sim.time.toFixed(0) +
    '초<br>격파 ' + st.killed + ' · 잃은 전차 ' + st.lost + '<br>발사 ' + st.shots + ' · 유효 타격 ' + st.hits + ' (' + acc2 + '%)</p><button id="oR">' + t('retry') + '</button></div>';
  $('oR').onclick = () => newGame();
}

function syncButtons() {
  $('bRun').textContent = running ? '⏸ ' + t('pause') : '▶ ' + t('run');
  $('bSpeed').classList.toggle('on', fast);
  $('bRev').classList.toggle('on', reverseOnce);
  $('hint').textContent = running ? t('hintRunning') : t('hintPaused');
}

function setRunning(r) {
  if (ended) return;
  running = r;
  syncButtons();
}

let cardSig = '';
function buildCards() {
  const mine = sim.tanks.filter((x) => x.team === 'player');
  const sig = mine.map((x) => [x.id, Math.ceil(x.hp), x.alive, view.sel.has(x.id), orderText(sim, x), x.reload > 0 ? Math.round((1 - x.reload / (60 / x.spec.gun.rateOfFire)) * 10) : 10].join(':')).join('|');
  if (sig === cardSig) return;
  cardSig = sig;
  $('cards').innerHTML = mine.map((x) => {
    const rl = x.reload > 0 ? 1 - x.reload / (60 / x.spec.gun.rateOfFire) : 1;
    return '<div class="card' + (view.sel.has(x.id) ? ' sel' : '') + (x.alive ? '' : ' dead') + '" data-id="' + x.id + '"><span class="n">' + x.label + '</span><b>' + x.spec.name.ko.replace(/ \(.*\)/, '') +
      '</b><div class="bar"><i style="width:' + Math.round((x.hp / x.spec.hp) * 100) + '%"></i></div><div class="bar rl"><i style="width:' + Math.round(rl * 100) + '%"></i></div><div class="o">' + orderText(sim, x) + '</div></div>';
  }).join('');
}
$('cards').addEventListener('click', (e) => {
  const el = e.target.closest('.card');
  if (!el) return;
  if (running) { setRunning(false); return; }
  selectOnly(el.dataset.id);
});

function selectOnly(id) {
  const tk = sim.tanks.find((x) => x.id === id);
  if (!tk || !tk.alive) return;
  if (view.sel.size === 1 && view.sel.has(id)) view.sel.clear();
  else { view.sel.clear(); view.sel.add(id); }
  buildCards();
}

$('bRun').onclick = () => setRunning(!running);
$('bSpeed').onclick = () => { fast = !fast; syncButtons(); };
$('bSquad').onclick = () => {
  const alive = sim.tanks.filter((x) => x.team === 'player' && x.alive).map((x) => x.id);
  if (alive.every((id) => view.sel.has(id))) view.sel.clear();
  else view.sel = new Set(alive);
  buildCards();
};
$('bRev').onclick = () => { reverseOnce = !reverseOnce; syncButtons(); };
$('bStop').onclick = () => {
  if (!view.sel.size) return toast(t('pickFirst'));
  issue(sim, [...view.sel], { type: 'stop' });
  buildCards();
};

// ---- 지도 입력 ----
const ptrs = new Map();
let gesture = null;
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
  if (ptrs.size === 1) gesture = { moved: false, pinch: false };
  else if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()];
    gesture = { moved: true, pinch: true, d0: Math.hypot(a.x - b.x, a.y - b.y), z0: view.cam.zoom };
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
    clampCam(view);
    return;
  }
  if (!gesture.moved && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 9) return;
  gesture.moved = true;
  const s = scaleOf(view);
  view.cam.x -= dx / s;
  view.cam.y -= dy / s;
  clampCam(view);
});
function endPtr(e) {
  const p = ptrs.get(e.pointerId);
  ptrs.delete(e.pointerId);
  if (!p || !gesture) return;
  if (ptrs.size === 0) {
    if (!gesture.moved && e.type === 'pointerup') onTap(e.clientX, e.clientY);
    gesture = null;
  }
}
canvas.addEventListener('pointerup', endPtr);
canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); view.cam.zoom *= e.deltaY < 0 ? 1.1 : 0.9; clampCam(view); }, { passive: false });

function onTap(sx, sy) {
  if (ended) return;
  if (running) { setRunning(false); return; }
  const hit = pickTank(view, sx, sy);
  if (hit && hit.team === 'player') return selectOnly(hit.id);
  if (!view.sel.size) return toast(t('pickFirst'));
  const ids = [...view.sel];
  if (hit && hit.team === 'enemy') {
    if (!sim.visible.player.has(hit.id) && !sim.known.player[hit.id]) return toast(t('unknownEnemy'));
    issue(sim, ids, { type: 'attack', target: hit.id });
  } else {
    const w = toWorld(view, sx, sy);
    if (!issue(sim, ids, { type: 'move', x: w.x, y: w.y, reverse: reverseOnce })) return toast(t('cantGo'));
    if (reverseOnce) { reverseOnce = false; syncButtons(); }
  }
  buildCards();
}

// ---- 루프 ----
let last = performance.now();
function frame(now) {
  const rdt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (sim && view) {
    if (running && !ended) {
      acc += rdt * (fast ? 2 : 1);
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

loadData().then((d) => { data = d; newGame(); requestAnimationFrame(frame); }).catch(showError);
window.__tt = { get sim() { return sim; }, get view() { return view; } };
