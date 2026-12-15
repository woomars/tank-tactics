import test from 'node:test';
import assert from 'node:assert/strict';
import { DICT, LANGS, detectLang, setLang, t, loc } from '../js/text.js';
import { loadAll } from './helpers.js';

const HANGUL = /[가-힣]/;

test('모든 글자 키가 ko/en/ja 세 언어에 있고 비어 있지 않다', () => {
  const keys = Object.keys(DICT.ko).sort();
  for (const l of LANGS) {
    assert.deepEqual(Object.keys(DICT[l]).sort(), keys, l + ' 키가 다름');
    for (const k of keys) assert.ok(String(DICT[l][k]).trim().length > 0, l + '.' + k + ' 비어 있음');
  }
});
test('en/ja 글자에는 한글이 없다', () => {
  for (const l of ['en', 'ja']) for (const [k, v] of Object.entries(DICT[l])) assert.ok(!HANGUL.test(v), l + '.' + k + ': ' + v);
});
test('자리표시자 {..} 가 세 언어에서 같다', () => {
  const ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join(',');
  for (const k of Object.keys(DICT.ko)) for (const l of ['en', 'ja']) assert.equal(ph(DICT[l][k]), ph(DICT.ko[k]), l + '.' + k);
});
test('데이터 이름(전차, 미션)에도 en/ja 가 있고 한글이 없다', () => {
  const d = loadAll();
  for (const tk of d.tanks.tanks) for (const l of ['en', 'ja']) assert.ok(tk.name[l] && !HANGUL.test(tk.name[l]), tk.id + ' ' + l);
  for (const m of d.missions.missions) for (const f of ['name', 'goalText']) for (const l of ['en', 'ja']) assert.ok(m[f][l] && !HANGUL.test(m[f][l]), m.id + ' ' + f + ' ' + l);
});
test('언어 정하기: ?lang= > 저장값 > 브라우저 언어', () => {
  assert.deepEqual(detectLang('?lang=ja', 'en', 'ko-KR'), { lang: 'ja', save: true });
  assert.deepEqual(detectLang('?x=1&lang=en', null, 'ko'), { lang: 'en', save: true });
  assert.equal(detectLang('', 'ja', 'ko').lang, 'ja');
  assert.equal(detectLang('', null, 'ko-KR').lang, 'ko');
  assert.equal(detectLang('', null, 'ja-JP').lang, 'ja');
  assert.equal(detectLang('', null, 'fr-FR').lang, 'en');
  assert.equal(detectLang('?lang=xx', 'en', 'ko').lang, 'en', '모르는 값은 무시');
});
test('t(): 언어 바꾸면 문구가 바뀌고 {} 가 채워진다', () => {
  setLang('en');
  assert.equal(t('resultTime', { s: 12 }), 'Time 12s');
  setLang('ja');
  assert.equal(t('resultTime', { s: 12 }), '所要時間 12秒');
  assert.equal(loc({ ko: '가', en: 'a', ja: 'あ' }), 'あ');
  setLang('ko');
  assert.equal(t('resultTime', { s: 12 }), '걸린 시간 12초');
});
