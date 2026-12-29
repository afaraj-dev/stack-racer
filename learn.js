// Learning rules for Times Table Town. No drawing here, so tools/check_learn.mjs can test them alone.
// `facts` maps "6x7" to { right, run, lit, step, due }. 6 x 7 and 7 x 6 share one entry.

// Tuning knobs
const QUICK = { starter: 6000, racer: 4000 }; // ms that still counts as quick
const NEW_PER_ROUND = 3;
const RETRY_AFTER = 3;           // questions before a missed fact returns
const PAD_AFTER = 2;             // right answers before the number pad replaces the buttons
const LIGHT_AFTER = 3;           // right and quick answers in a row that light a window
const REVIEW_DAYS = [1, 3, 7];
const EASY_FIRST = [1, 2, 10, 5, 3, 4, 6, 9, 7, 8];
const DAY = 24 * 60 * 60 * 1000;

const factKey = (a, b) => `${Math.min(a, b)}x${Math.max(a, b)}`;
const usesPad = f => !!f && f.right >= PAD_AFTER;
const isDue = (f, now) => !f.lit || f.due <= now;
const windows = (facts, table) => Array.from({ length: 10 }, (_, i) => !!facts[factKey(table, i + 1)]?.lit);
const allWindows = facts => Array.from({ length: 10 }, (_, i) => windows(facts, i + 1)).flat().filter(Boolean).length;

// Saves one answer. Returns true when it lights a new window.
function record(facts, a, b, right, quick, now) {
  const f = facts[factKey(a, b)] ??= { right: 0, run: 0, lit: false, step: 0, due: 0 };
  if (!right) {
    f.right = Math.min(f.right, PAD_AFTER - 1); // one more go with buttons, then the pad again
    f.run = f.step = 0;
    f.due = now;
    return false;
  }
  const onPad = usesPad(f), wasLit = f.lit, wasDue = isDue(f, now);
  f.right++;
  f.run = quick ? f.run + 1 : 0;
  if (onPad && f.run >= LIGHT_AFTER) f.lit = true;
  if (f.lit && wasDue) {
    f.due = now + (REVIEW_DAYS[f.step] - 1 / 6) * DAY; // 4 hours early, so the same time tomorrow counts
    f.step = Math.min(f.step + 1, REVIEW_DAYS.length - 1);
  }
  return f.lit && !wasLit;
}

const newRound = () => ({ asked: [], fresh: 0, retry: [] });
const missed = (round, b) => round.retry.push({ b, at: round.asked.length + RETRY_AFTER });

// Which number to multiply `table` by next: retries, then due facts, then new ones, then any other.
function nextNumber(facts, table, round, now, random = Math.random) {
  const { asked, retry } = round, fact = b => facts[factKey(table, b)];
  const rested = b => !asked.slice(1 - RETRY_AFTER).includes(b);
  const leastAsked = list => list.sort((p, q) => asked.lastIndexOf(p) - asked.lastIndexOf(q) || fact(p).due - fact(q).due)[0];
  const waiting = b => retry.some(r => r.b === b);
  const free = EASY_FIRST.filter(b => rested(b) && !waiting(b));
  const back = retry.findIndex(r => r.at <= asked.length);
  let b;
  if (back >= 0) b = retry.splice(back, 1)[0].b;
  b ??= leastAsked(free.filter(n => fact(n) && isDue(fact(n), now)));
  if (!b && round.fresh < NEW_PER_ROUND) {
    b = free.find(n => !fact(n));
    if (b) round.fresh++;
  }
  if (!b) {
    const seen = free.filter(n => fact(n));
    b = seen[Math.floor(random() * seen.length)] ?? asked.at(-2) ?? asked.at(-1);
  }
  asked.push(b);
  return b;
}

// The answer and two believable wrong ones, shuffled.
function choices(a, b, random = Math.random) {
  const shuffle = list => list.map(v => [random(), v]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
  const near = [...shuffle([a * (b - 1), a * (b + 1), b * (a - 1), b * (a + 1)]), a * b + 1, a * b + 2];
  const wrong = [...new Set(near)].filter(n => n > 0 && n !== a * b).slice(0, 2);
  return shuffle([a * b, ...wrong]);
}

// Rainbow Road: `count` [a, b] questions from learned facts, never the same one twice running.
function mixedRun(facts, count, random = Math.random) {
  const lit = Object.keys(facts).filter(k => facts[k].lit), run = [];
  let bag = [];
  while (run.length < count && lit.length) {
    if (!bag.length) bag = [...lit];
    let i = Math.floor(random() * bag.length);
    if (bag.length > 1 && bag[i] === run.at(-1)) i = (i + 1) % bag.length;
    run.push(bag.splice(i, 1)[0]);
  }
  return run.map(k => k.split('x').map(Number)).map(q => random() < 0.5 ? q : q.reverse());
}
