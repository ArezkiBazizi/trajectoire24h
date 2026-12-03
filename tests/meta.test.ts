import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame } from '../src/engine/state';
import { computeEnding } from '../src/engine/day';
import { newMeta, mergeLife, buy, SHOP, dailyChallenge, heirOptions, startOptions } from '../src/engine/meta';

function endedLife() {
  const s = newGame({ seed: 9 });
  s.day = 480;
  s.seenCards = ['w_meeting', 'r_lisbon'];
  s.achievements = ['Certifié'];
  s.souvenirs = 12;
  s.money = 50000;
  s.ending = computeEnding(s, 'retraite');
  return s;
}

test('une vie terminée rapporte des Souvenirs et remplit le codex', () => {
  const m = newMeta();
  const r = mergeLife(m, endedLife());
  assert.ok(r.souvenirs > 12, `souvenirs ${r.souvenirs}`);
  assert.equal(m.souvenirs, r.souvenirs);
  assert.ok(m.codex.cards.r_lisbon >= 1);
  assert.ok(Object.keys(m.codex.archetypes).length === 1);
  assert.equal(m.lives, 1);
  assert.ok(r.newEntries >= 3);
});

test('les achats coûtent des Souvenirs et échouent sans fonds', () => {
  const m = newMeta();
  const item = SHOP.find((i) => i.id === 'origin:sportif')!;
  assert.equal(buy(m, item.id), false);
  m.souvenirs = item.cost + 5;
  assert.equal(buy(m, item.id), true);
  assert.equal(m.souvenirs, 5);
  assert.ok(m.unlocked.includes('origin:sportif'));
  assert.equal(buy(m, item.id), false);
});

test('le défi du jour est déterministe et sans série', () => {
  const a = dailyChallenge(new Date(2026, 11, 4));
  const b = dailyChallenge(new Date(2026, 11, 4));
  assert.deepEqual({ ...a, check: 0 }, { ...b, check: 0 });
  assert.equal(a.seed, 20261204);
});

test("l'enfant hérite d'une part plafonnée du patrimoine", () => {
  const s = endedLife();
  s.money = 2_000_000;
  const h = heirOptions(s);
  assert.ok(h.inherit!.money <= 60000);
  assert.equal(h.inherit!.parent, s.name);
});

test('les options de départ reprennent les déblocages choisis', () => {
  const m = newMeta();
  m.unlocked.push('trait:sociable', 'pack:couple', 'hint:indice_sante');
  const o = startOptions(m, { origin: 'standard', trait: 'sociable' });
  assert.equal(o.trait, 'sociable');
  assert.deepEqual(o.packs, ['couple']);
  assert.deepEqual(o.hints, ['indice_sante']);
});
