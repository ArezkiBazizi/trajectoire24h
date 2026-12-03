import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rng, seedRng, getRngState, setRngState } from '../src/engine/rng';

test('même graine → même suite', () => {
  seedRng(20261204);
  const a = [rng(), rng(), rng()];
  seedRng(20261204);
  const b = [rng(), rng(), rng()];
  assert.deepEqual(a, b);
  a.forEach((x) => assert.ok(x >= 0 && x < 1));
});

test("l'état peut être sauvegardé puis restauré", () => {
  seedRng(7);
  rng();
  const st = getRngState();
  const x = rng();
  setRngState(st);
  assert.equal(rng(), x);
});
