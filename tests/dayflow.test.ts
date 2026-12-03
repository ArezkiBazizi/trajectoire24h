import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, GameState } from '../src/engine/state';
import { beginDay, advance, choose, previewImpact, autoDay } from '../src/engine/flow';
import { schedule } from '../src/engine/deck';
import { getRngState, seedRng } from '../src/engine/rng';
import { deathCause } from '../src/engine/legacy';

function playDay(s: GameState, pick: (s: GameState) => string = (g) => g.flow!.decision!.options.find((o) => !o.disabled)!.id) {
  if (!s.flow) beginDay(s);
  let hours = 0;
  let decisions = 0;
  for (let guard = 0; guard < 200; guard++) {
    if (s.flow?.decision) {
      decisions++;
      choose(s, pick(s));
      continue;
    }
    const st = advance(s);
    if (!st) continue;
    hours += st.hours;
    if (st.end) break;
  }
  return { hours, decisions };
}

test('une journée de semaine se joue en ≤ 24 h et produit un bilan', () => {
  seedRng(1);
  const s = newGame({ seed: 1 });
  s.pendingEvent = null;
  const r = playDay(s);
  assert.ok(r.hours <= 24.001, `heures ${r.hours}`);
  assert.ok(r.decisions >= 1 && r.decisions <= 6, `décisions ${r.decisions}`);
  assert.equal(s.day, 1);
  assert.ok(s.report);
  assert.equal(s.flow, null);
});

test("le choix d'intro fixe l'ambition de vie", () => {
  const s = newGame({ seed: 2 });
  beginDay(s);
  advance(s);
  assert.equal(s.flow!.decision!.id, 'card:intro');
  choose(s, s.flow!.decision!.options[0].id);
  assert.ok(s.objectives.ambition);
});

test('un choix répété 5 fois devient une habitude', () => {
  const s = newGame({ seed: 3 });
  s.pendingEvent = null;
  const pickBreakfast = (g: GameState) => {
    const d = g.flow!.decision!;
    if (d.habitKey === 'breakfast') return 'bf_cook';
    return d.options.find((o) => !o.disabled)!.id;
  };
  for (let i = 0; i < 5; i++) {
    s.report = null;
    playDay(s, pickBreakfast);
  }
  assert.equal(s.habits.breakfast?.auto, true);
});

test('une conséquence différée revient avec le rappel du choix', () => {
  const s = newGame({ seed: 4 });
  s.pendingEvent = null;
  schedule(s, 'csq_atlas_refused', 1, 'tu as refusé le projet Atlas');
  playDay(s);
  s.report = null;
  let seen = '';
  playDay(s, (g) => {
    const d = g.flow!.decision!;
    if (d.cardId === 'csq_atlas_refused') seen = d.reminder ?? '';
    return d.options.find((o) => !o.disabled)!.id;
  });
  assert.match(seen, /Atlas/);
});

test("l'aperçu ne modifie ni l'état ni l'aléa", () => {
  const s = newGame({ seed: 5 });
  s.pendingEvent = null;
  beginDay(s);
  let d = null;
  for (let i = 0; i < 20 && !d; i++) {
    advance(s);
    d = s.flow?.decision ?? null;
  }
  assert.ok(d);
  const before = JSON.stringify(s);
  const r = getRngState();
  const imp = previewImpact(s, d!.options[0].id);
  assert.equal(JSON.stringify(s), before);
  assert.equal(getRngState(), r);
  assert.equal(typeof imp, 'object');
});

test('objectifs du jour et de l’année présents', () => {
  const s = newGame({ seed: 6 });
  beginDay(s);
  assert.ok(s.objectives.today);
  assert.ok(s.objectives.year);
});

test('cause de décès = source dominante de perte de vie', () => {
  const s = newGame({ seed: 7 });
  s.lifeLoss = { malbouffe: 400, sommeil: 100, stress: 50 };
  assert.match(deathCause(s), /cardiaque|fast-food/i);
});

test('une vie entière en pilote automatique va jusqu’à une fin', () => {
  for (const seed of [11, 12, 13]) {
    seedRng(seed);
    const s = newGame({ seed });
    let guard = 0;
    while (!s.ending && guard++ < 700) {
      s.report = null;
      autoDay(s, { stopOnEvents: false });
    }
    assert.ok(s.ending, `seed ${seed} sans fin (jour ${s.day})`);
  }
});

test('une journée ne dépasse jamais 24 h, même avec des cartes qui ajoutent du temps', async () => {
  const { addBlock, hoursUsed } = await import('../src/engine/state');
  const s = newGame({ seed: 21 });
  addBlock(s, 'Bureau', 20, 'work');
  addBlock(s, 'Rush client', 3, 'work');
  addBlock(s, 'Pot de départ', 2, 'social');
  assert.ok(hoursUsed(s) <= 24.0001, `heures ${hoursUsed(s)}`);
});
