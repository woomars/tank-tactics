/** 화면 글자: 한국어(원문) · English · 日本語. 언어는 woomars.lang(localStorage) / ?lang= / 브라우저 언어 순으로 정한다. */
export const LANGS = ['ko', 'en', 'ja'];
export const LANG_LABEL = { ko: '한국어', en: 'English', ja: '日本語' };
export const DICT = {
  "ko": {
    "run": "재생",
    "pause": "정지",
    "fwd": "회전 이동",
    "rev": "후진",
    "hintPaused": "정지 중 · 전차 선택 후 지도에 선을 그어 이동 / 적을 눌러 공격",
    "hintRunning": "진행 중 · 화면을 누르면 멈춥니다",
    "pickFirst": "먼저 전차를 선택하세요",
    "cantGo": "갈 수 없는 곳입니다",
    "stopped": "명령을 취소했습니다",
    "unknownEnemy": "아직 모르는 적입니다",
    "win": "승리",
    "lose": "패배",
    "retry": "다시 하기",
    "start": "시작",
    "help": "시험판 규칙",
    "loadError": "불러오기 오류",
    "appTitle": "전차 작전 (개발 중)",
    "appName": "전차 작전",
    "resultTime": "걸린 시간 {s}초",
    "resultKills": "격파 {k} · 잃은 전차 {l}",
    "resultShots": "발사 {n} · 유효 타격 {h} ({p}%)",
    "bounce": "튕김",
    "miss": "빗나감",
    "oDead": "파괴",
    "oReverse": "후진",
    "oMove": "이동",
    "oAttack": "공격",
    "oAuto": "자동",
    "oApproach": "접근 후 공격",
    "oHold": "이동(사격 안 함)",
    "oIdle": "대기",
    "h1": "아래 카드를 누르면 한 대, 카드 위를 옆으로 그으면 그은 만큼 여러 대가 선택됩니다(전체 선택은 끝까지 긋기).",
    "h2": "선택한 뒤 지도에 선을 그리면 그 선을 따라 이동합니다. 한 번 누르면 그 지점으로 이동합니다.",
    "h3": "이동 중에도 보이는 가장 가까운 적을 자동으로 쏩니다. 적이 보이는데 가려는 방향이 차체 뒤쪽이면 \"회전 이동 / 후진\" 선택창이 뜹니다.",
    "h4": "선택한 상태에서 적을 누르면 그 적이 공격 목표가 됩니다. 멀면 사거리까지 접근합니다.",
    "h5": "아군 선택은 아래 카드로만 합니다(지도의 아군은 눌러도 선택되지 않음). 카드를 두 번 빠르게 누르면 그 전차의 명령이 취소됩니다.",
    "h6": "[재생]으로 시작하고, 진행 중 화면을 누르면 멈춰서 명령을 고칠 수 있습니다. [x1]을 누를 때마다 배속이 x5까지 올라갑니다."
  },
  "en": {
    "run": "Play",
    "pause": "Pause",
    "fwd": "Turn & go",
    "rev": "Reverse",
    "hintPaused": "Paused · Select a tank, draw a route to move / tap an enemy to attack",
    "hintRunning": "Running · Tap the screen to pause",
    "pickFirst": "Select a tank first",
    "cantGo": "Can't go there",
    "stopped": "Orders cancelled",
    "unknownEnemy": "Unknown enemy",
    "win": "Victory",
    "lose": "Defeat",
    "retry": "Retry",
    "start": "Start",
    "help": "Test build rules",
    "loadError": "Load error",
    "appTitle": "Tank Tactics (in development)",
    "appName": "Tank Tactics",
    "resultTime": "Time {s}s",
    "resultKills": "Kills {k} · Lost {l}",
    "resultShots": "Shots {n} · Hits {h} ({p}%)",
    "bounce": "Bounce",
    "miss": "Miss",
    "oDead": "Destroyed",
    "oReverse": "Reverse",
    "oMove": "Move",
    "oAttack": "Attack",
    "oAuto": "Auto",
    "oApproach": "Approach & attack",
    "oHold": "Move (hold fire)",
    "oIdle": "Idle",
    "h1": "Tap a card below to select one tank; swipe across the cards to select several (swipe to the end for all).",
    "h2": "With tanks selected, draw a line on the map to move along it. A single tap moves to that spot.",
    "h3": "Tanks fire at the nearest visible enemy even while moving. If an enemy is visible and you head behind the tank, a \"Turn & go / Reverse\" choice appears.",
    "h4": "With tanks selected, tap an enemy to make it the target. If it is far, the tank approaches to firing range.",
    "h5": "Select tanks with the cards only (tapping a friendly tank on the map does not select it). Double-tap a card to cancel that tank’s orders.",
    "h6": "Press [Play] to start; tap the screen while running to pause and revise orders. Each tap on [x1] raises the speed up to x5."
  },
  "ja": {
    "run": "再生",
    "pause": "停止",
    "fwd": "旋回移動",
    "rev": "後退",
    "hintPaused": "停止中・戦車を選び、地図に線を引いて移動／敵をタップで攻撃",
    "hintRunning": "進行中・画面をタップで停止",
    "pickFirst": "まず戦車を選んでください",
    "cantGo": "行けない場所です",
    "stopped": "命令を取り消しました",
    "unknownEnemy": "まだ知らない敵です",
    "win": "勝利",
    "lose": "敗北",
    "retry": "もう一度",
    "start": "開始",
    "help": "テスト版のルール",
    "loadError": "読み込みエラー",
    "appTitle": "戦車作戦（開発中）",
    "appName": "戦車作戦",
    "resultTime": "所要時間 {s}秒",
    "resultKills": "撃破 {k}・損失 {l}",
    "resultShots": "発射 {n}・有効弾 {h}（{p}%）",
    "bounce": "跳弾",
    "miss": "外れ",
    "oDead": "撃破",
    "oReverse": "後退",
    "oMove": "移動",
    "oAttack": "攻撃",
    "oAuto": "自動",
    "oApproach": "接近して攻撃",
    "oHold": "移動（撃たない）",
    "oIdle": "待機",
    "h1": "下のカードをタップで1両、カードの上を横になぞるとなぞった分だけ複数選べます（全員はいちばん端までなぞる）。",
    "h2": "選んだあと地図に線を引くと、その線に沿って移動します。1回タップするとその地点へ移動します。",
    "h3": "移動中も見えている最も近い敵を自動で撃ちます。敵が見えていて進む向きが車体の後ろ側なら「旋回移動／後退」の選択が出ます。",
    "h4": "選んだ状態で敵をタップすると、その敵が攻撃目標になります。遠いときは射程まで接近します。",
    "h5": "味方の選択は下のカードだけです（地図上の味方をタップしても選ばれません）。カードを素早く2回タップすると、その戦車の命令を取り消します。",
    "h6": "[再生]で開始、進行中に画面をタップすると止まって命令を直せます。[x1]を押すたびに倍速がx5まで上がります。"
  }
};

const KEY = 'woomars.lang';
let lang = 'ko';

/** 우선순위: ① 주소 ?lang= (저장도 함) ② 저장값 ③ 브라우저 언어 */
export function detectLang(search, stored, navLang) {
  const m = /[?&]lang=(ko|en|ja)\b/.exec(search || '');
  if (m) return { lang: m[1], save: true };
  if (LANGS.includes(stored)) return { lang: stored, save: false };
  const n = String(navLang || '').toLowerCase();
  if (n.startsWith('ko')) return { lang: 'ko', save: false };
  if (n.startsWith('ja')) return { lang: 'ja', save: false };
  return { lang: 'en', save: false };
}

export function initLang() {
  let stored = null;
  try { stored = localStorage.getItem(KEY); } catch (e) { /* 저장소 사용 불가 */ }
  const r = detectLang(typeof location !== 'undefined' ? location.search : '', stored, typeof navigator !== 'undefined' ? navigator.language : '');
  lang = r.lang;
  if (r.save) setLang(r.lang);
  return lang;
}
export function setLang(l) {
  if (!LANGS.includes(l)) return;
  lang = l;
  try { localStorage.setItem(KEY, l); } catch (e) { /* 저장소 사용 불가 */ }
}
export const getLang = () => lang;

export function t(key, params) {
  const v = DICT[lang][key];
  if (v === undefined) throw new Error('글자 키 없음: ' + key);
  return params ? v.replace(/\{(\w+)\}/g, (_, k) => (params[k] === undefined ? '' : String(params[k]))) : v;
}
/** 데이터(전차 이름, 미션 이름 등)의 {ko,en,ja} 값을 지금 언어로 */
export const loc = (o) => (o && (o[lang] || o.ko)) || '';
