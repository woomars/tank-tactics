import { readFileSync } from 'node:fs';
const rd = (f) => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url), 'utf8'));
export const loadAll = () => ({ tanks: rd('tanks.json'), rules: rd('rules.json'), missions: rd('missions.json') });
export function miniMission(rows, units, seed = 1) {
  return { id: 't', seed, map: rows, units };
}
