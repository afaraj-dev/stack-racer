// Checks the learning rules: node tools/check_learn.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../learn.js', import.meta.url), 'utf8');
const { DAY, factKey, usesPad, windows, allWindows, record, newRound, missed, nextNumber, choices, mixedRun } =
  new Function(`${src}; return { DAY, factKey, usesPad, windows, allWindows, record, newRound, missed, nextNumber, choices, mixedRun }`)();

// Lighting: buttons twice, then the pad; the third quick answer lights both houses.
let f = {};
assert.equal(record(f, 6, 7, true, true, 0), false);
assert.equal(usesPad(f['6x7']), false);
record(f, 7, 6, true, true, 0);
assert.equal(usesPad(f['6x7']), true);
assert.equal(record(f, 6, 7, true, true, 0), true);
assert.ok(windows(f, 6)[6] && windows(f, 7)[5]);
assert.equal(allWindows(f), 2);

// Spacing: 1, 3, 7, 7 days, and early practice doesn't move the date.
let now = 0;
for (const days of [1, 3, 7, 7]) {
  const due = f['6x7'].due;
  assert.ok(due > now + (days - 0.2) * DAY && due <= now + days * DAY, `review after ${days} days`);
  record(f, 6, 7, true, true, due - 1);
  assert.equal(f['6x7'].due, due);
  record(f, 6, 7, true, true, now = due);
}
// A miss: window stays lit, buttons return, fact is due now.
record(f, 6, 7, false, false, now);
assert.ok(f['6x7'].lit && !usesPad(f['6x7']) && f['6x7'].due === now);

// Slow answers don't light a window, and break the run.
f = {};
for (const quick of [true, true, false, true, true]) assert.equal(record(f, 3, 4, true, quick, 0), false);
assert.equal(record(f, 3, 4, true, true, 0), true);

// A missed fact comes back after exactly 3 more questions... at most 3 new facts per round.
for (let table = 1; table <= 10; table++) {
  f = {};
  let rounds = 0;
  while (windows(f, table).includes(false)) {
    assert.ok(++rounds < 20, `table ${table} can be finished`);
    const before = new Set(Object.keys(f)), round = newRound();
    let missAt = -1, missB;
    for (let i = 0; i < 10; i++) {
      const b = nextNumber(f, table, round, 0);
      assert.ok(b >= 1 && b <= 10);
      if (i) assert.notEqual(b, round.asked[i - 1], 'never twice running');
      if (missAt >= 0 && i === missAt + 4) assert.equal(b, missB, 'missed fact returns');
      const miss = i === 1 && rounds === 1;
      record(f, table, b, !miss, true, 0);
      if (miss) { missed(round, b); missAt = i; missB = b; }
    }
    assert.ok(Object.keys(f).filter(k => !before.has(k)).length <= 3, 'at most 3 new');
  }
  const round = newRound(); // a finished house still gives a full round
  for (let i = 0; i < 10; i++) assert.ok(nextNumber(f, table, round, 0));
}

// Choices: 3 different positive numbers, exactly one right.
for (let a = 1; a <= 10; a++) for (let b = 1; b <= 10; b++) for (let i = 0; i < 20; i++) {
  const c = choices(a, b);
  assert.equal(new Set(c).size, 3);
  assert.equal(c.filter(n => n === a * b).length, 1);
  assert.ok(c.every(n => n > 0));
}

// Rainbow Road: only learned facts, never repeated back to back.
f = {};
for (let b = 1; b <= 5; b++) for (let i = 0; i < 3; i++) record(f, 6, b, true, true, 0);
record(f, 9, 9, true, true, 0);
for (let i = 0; i < 200; i++) {
  const run = mixedRun(f, 20).map(([a, b]) => factKey(a, b));
  assert.equal(run.length, 20);
  assert.ok(!run.includes('9x9') && run.every((k, j) => k !== run[j - 1]));
}
console.log('learning rules OK');
