import { readFileSync } from 'node:fs';
export const NOW = new Date('2026-12-22T07:10:00Z');
export const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url)));
export const near = (assert, actual, expected, tol) =>
  assert.ok(Math.abs(actual - expected) <= tol, `${actual} ei ole ${expected} ± ${tol}`);
