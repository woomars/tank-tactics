/** 데이터(JSON) 검사. 값이 빠지면 조용히 기본값을 쓰지 않고 오류를 낸다. */
const need = (cond, msg, errs) => { if (!cond) errs.push(msg); };
const num = (v) => typeof v === 'number' && Number.isFinite(v);

export function validate(data) {
  const errs = [];
  const { tanks, rules, missions } = data;
  need(tanks && Array.isArray(tanks.tanks), 'tanks.json: tanks 배열이 없음', errs);
  need(tanks && tanks.damageRule && num(tanks.damageRule.noDamageBelowArmorRatio) && num(tanks.damageRule.rangePenetrationLossAtMax), 'tanks.json: damageRule 값 누락', errs);
  const ids = new Set();
  for (const t of (tanks && tanks.tanks) || []) {
    const w = 'tanks.json ' + t.id + ': ';
    need(typeof t.id === 'string', w + 'id 없음', errs);
    need(!ids.has(t.id), w + 'id 중복', errs);
    ids.add(t.id);
    for (const l of ['ko', 'en', 'ja']) need(t.name && typeof t.name[l] === 'string' && t.name[l], w + 'name.' + l + ' 없음', errs);
    need(num(t.hp), w + 'hp', errs);
    for (const k of ['front', 'side', 'rear']) need(t.armor && num(t.armor[k]), w + 'armor.' + k, errs);
    for (const k of ['penetration', 'damage', 'range', 'rateOfFire']) need(t.gun && num(t.gun[k]), w + 'gun.' + k, errs);
    for (const k of ['turnSpeed', 'arc']) need(t.turret && num(t.turret[k]), w + 'turret.' + k, errs);
    for (const k of ['speed', 'reverseSpeed', 'hullTurnSpeed']) need(t.move && num(t.move[k]), w + 'move.' + k, errs);
  }
  need(rules && num(rules.dt) && rules.sight && rules.hit && rules.ai && rules.terrain && rules.face, 'rules.json: 필수 항목 누락', errs);
  for (const m of (missions && missions.missions) || []) {
    const w = 'missions.json ' + m.id + ': ';
    for (const l of ['ko', 'en', 'ja']) {
      need(m.name && m.name[l], w + 'name.' + l, errs);
      need(m.goalText && m.goalText[l], w + 'goalText.' + l, errs);
    }
    need(Array.isArray(m.map) && m.map.length > 0, w + 'map', errs);
    need(num(m.seed), w + 'seed', errs);
    need(Array.isArray(m.units) && m.units.length > 0, w + 'units', errs);
    for (const u of m.units || []) {
      need(ids.has(u.type), w + u.id + ' 알 수 없는 전차 ' + u.type, errs);
      need(u.team === 'player' || u.team === 'enemy', w + u.id + ' team', errs);
      need(num(u.x) && num(u.y), w + u.id + ' 좌표', errs);
    }
  }
  return errs;
}

export async function loadData(base = './data/') {
  const get = async (f) => {
    const r = await fetch(base + f + '?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error(f + ' 불러오기 실패 (' + r.status + ')');
    return r.json();
  };
  const [tanks, rules, missions] = await Promise.all([get('tanks.json'), get('rules.json'), get('missions.json')]);
  const data = { tanks, rules, missions };
  const errs = validate(data);
  if (errs.length) throw new Error('데이터 오류:\n' + errs.join('\n'));
  return data;
}
