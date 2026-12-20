import test from "node:test";
import assert from "node:assert/strict";
import {
  nextRound,
  schedule,
  begin,
  start,
  qualify,
  record,
  standings,
  complete,
  swiss,
  bracket,
  winner,
} from "../src/tournament.js";
const setup = (n, mode = "mix") => ({
  mode,
  cut: 6,
  players: Array.from({ length: n }, (_, i) => ({ id: String(i) })),
  tree: [],
  league: [],
});
function play(t) {
  const round = (t.tree.length ? t.tree : t.league).at(-1);
  return round.reduce(
    (x, g, i) => (g.b ? record(x, i, i % 2 ? [1, 3] : [3, 0]) : x),
    t,
  );
}
test("Runde zwei trennt Gewinner und Verlierer", () => {
  for (const n of [4, 8, 12, 16, 32, 64, 128]) {
    const t = play(start(setup(n)));
    const winners = t.league[0].map(winner);
    for (const g of swiss(t))
      assert.equal(winners.includes(g.a), winners.includes(g.b));
  }
});
test("Zusatzspiele rotieren und jeder hat genau ein Wertungsspiel pro Runde", () => {
  for (let n = 2; n < 26; n++) {
    let t = start(setup(n));
    for (let i = 0; i < 15; i++) {
      const ids = t.league
        .at(-1)
        .flatMap((g) => [g.a, g.b])
        .filter(Boolean);
      assert.equal(ids.length, n + (n % 2));
      assert.equal(new Set(ids).size, n);
      t = play(t);
      assert.ok(standings(t).every((x) => x.won + x.lost + x.drawn === i + 1));
      const byes = standings(t).map((x) => x.extras);
      assert.ok(Math.max(...byes) - Math.min(...byes) <= 1);
      t.league.push(swiss(t));
    }
  }
});
test("K.-o.-Baum bei geraden und ungeraden Teilnehmerzahlen", () => {
  for (let n = 2; n <= 128; n++) {
    let t = start(setup(n, "ko"));
    while (!t.finished) t = nextRound(play(t));
    assert.equal(t.tree.flat().filter((g) => g.score).length, n - 1);
    assert.equal(
      standings(t, true).reduce((s, p) => s + p.won, 0),
      n - 1,
    );
  }
});
test("Top 6 nach Liga, Freilose und separate Statistiken", () => {
  let t = start(setup(10));
  assert.equal(qualify(t), t);
  t = play(t);
  const rows = standings(t);
  t = qualify(t);
  assert.deepEqual(
    t.tree[0].filter((g) => !g.b).map((g) => g.a),
    rows.slice(0, 2).map((p) => p.id),
  );
  assert.deepEqual(
    new Set(t.tree[0].flatMap((g) => [g.a, g.b]).filter(Boolean)),
    new Set(rows.slice(0, 6).map((p) => p.id)),
  );
  while (!t.finished) t = nextRound(play(t));
  assert.deepEqual(rows, standings(t));
  assert.ok(complete(t.tree.at(-1)));
});
test("Standardsetzung für acht Plätze", () =>
  assert.deepEqual(
    bracket(["1", "2", "3", "4", "5", "6", "7", "8"]).map((g) => g.a + g.b),
    ["18", "45", "27", "36"],
  ));

test("Das nächste Paar kommt an das frei gewordene Board", () => {
  const t = schedule({ ...start(setup(10)), boards: 2 });
  assert.deepEqual(
    t.league[0].map((g) => g.board),
    [1, 2, undefined, undefined, undefined],
  );
  const after = record(t, 1, [3, 0]);
  assert.equal(after.league[0][2].board, 2);
  assert.equal(after.league[0][2].ready, true);
  assert.equal(after.league[0][0].board, 1);
  assert.equal(nextRound(after), after);
  const active = begin(JSON.parse(JSON.stringify(after)), 2);
  assert.equal(active.league[0][2].ready, false);
  assert.equal(record(active, 0, [1, 3]).league[0][3].board, 1);
});
import { formatFor, evaluateSets } from "../src/formats.js";
import { withExample } from "../src/example.js";
test("Mehr Gewinnsätze entscheiden auch bei weniger Legs", () => {
  const t = start({ ...setup(2, "ko"), formats: { 1: { legs: 3, sets: 2 } } });
  assert.equal(record(t, 0, [[3, 0]]), t);
  assert.equal(
    record(t, 0, [
      [3, 0],
      [3, 2],
      [0, 3],
    ]),
    t,
  );
  const result = record(t, 0, [
    [3, 2],
    [0, 3],
    [3, 2],
  ]);
  const game = result.tree[0][0];
  assert.deepEqual(game.score, [2, 1]);
  assert.equal(winner(game), game.a);
  assert.deepEqual(game.legTotals, [6, 7]);
  assert.equal(standings(result, true)[0].legs, 6);
  assert.equal(evaluateSets([[4, 2]], formatFor(t)), null);
});
test("Masters 32 wird einmal angelegt und alle Phasen verwenden ihre eigenen Regeln", () => {
  const db = withExample({ list: [], active: null });
  assert.equal(withExample(db).list.length, 1);
  let t = start(db.list[0]);
  assert.equal(new Set(t.players.map((p) => p.alias)).size, 32);
  const playRound = () => {
    const { sets, legs } = formatFor(t);
    const r = (t.tree.length ? t.tree : t.league).at(-1);
    for (let i = 0; i < r.length; i++)
      t = record(
        t,
        i,
        Array.from({ length: sets }, () => [legs, 0]),
      );
  };
  for (let i = 0; i < 5; i++) {
    playRound();
    t = nextRound(t);
  }
  t = qualify(t);
  for (const [legs, sets] of [
    [3, 1],
    [2, 2],
    [3, 3],
  ]) {
    assert.deepEqual(formatFor(t), { sets, legs });
    playRound();
    t = nextRound(t);
  }
  assert.equal(t.finished, true);
});
import { deadline, startDue, nextDeadline } from "../src/tournament.js";
test("Automatik zählt pro Board ab dem Aufruf, auch nach erneutem Laden", () => {
  const t = schedule({ ...start(setup(10)), boards: 2 });
  const after = record(t, 1, [3, 0]);
  const at = after.league[0][2].calledAt;
  assert.equal(nextDeadline(after), at + 60000);
  assert.equal(startDue(after, at + 59999), after);
  const saved = JSON.parse(JSON.stringify(after));
  const resumed = startDue(schedule(saved, at + 60001), at + 60001);
  assert.equal(resumed.league[0][2].ready, false);
  assert.equal(resumed.league[0][3].board, undefined);
  assert.equal(nextDeadline({ ...after, autoStart: 0 }), Infinity);
  assert.equal(nextDeadline(begin(after, 2)), Infinity);
  assert.equal(
    deadline({ ...after, autoStart: 90 }, after.league[0][2]),
    at + 90000,
  );
});
import { applyControl } from "../src/control.js";
import { snapshot } from "../src/snapshot.js";
const fixed = { liga: { kind: "fixed", legs: 2, sets: 1 } };
const fixedLeague = (n) => ({ ...setup(n, "liga"), boards: 3, formats: fixed });
test("3/1/0, Korrekturen und Sortierung über zwei Runden", () => {
  let t = start(fixedLeague(6), { slots: ["0", "1", "2", "3", "4", "5"] });
  assert.equal(record(t, 0, [1, 0]), t);
  assert.equal(record(t, 1, [2, 1]), t);
  t = record(t, 0, [1, 1]);
  assert.equal(winner(t.league[0][0]), null);
  assert.equal(snapshot(t).games.length, 2);
  t = record(record(t, 1, [2, 0]), 2, [0, 2]);
  assert.ok(complete(t.league[0]));
  assert.deepEqual(
    standings(t).map((p) => p.points),
    [3, 3, 1, 1, 0, 0],
  );
  assert.ok(standings(t).every((p) => p.points === p.won * 3 + p.drawn));
  t = record(t, 2, [1, 1]);
  assert.deepEqual(
    standings(t).map((p) => p.points),
    [3, 1, 1, 1, 1, 0],
  );
  t = nextRound(t);
  for (let i = 0; i < 3; i++) t = record(t, i, [1, 1]);
  assert.deepEqual(
    standings(t).map((p) => p.points),
    [4, 2, 2, 2, 2, 1],
  );
});
test("Nur der fünfte Spieler bekommt die Wertung aus dem Zusatzspiel", () => {
  const t = applyControl(fixedLeague(5), {
    kind: "start",
    manual: { slots: ["4", "2", "1", "3", "0"], helper: "1" },
  });
  const games = t.league[0];
  assert.deepEqual(
    games.map((g) => g.board),
    [1, 2, undefined],
  );
  assert.equal(record(t, 2, [2, 0]), t);
  const first = record(t, 0, [1, 1]);
  assert.equal(first.league[0][2].board, undefined);
  const eligible = record(first, 1, [0, 2]);
  const played = record(eligible, 2, [0, 2]);
  assert.ok(complete(played.league[0]));
  const helper = standings(played).find((x) => x.id === "1");
  assert.deepEqual(
    [helper.points, helper.legs, helper.against, helper.lost, helper.won],
    [0, 0, 2, 1, 0],
  );
  for (const [score, points] of [
    [[2, 0], 3],
    [[1, 1], 1],
    [[0, 2], 0],
  ]) {
    const rows = standings(record(eligible, 2, score));
    assert.equal(rows.find((x) => x.id === "0").points, points);
    assert.equal(rows.find((x) => x.id === "1").points, 0);
  }
  assert.equal(applyControl(t, { kind: "start" }), t);
});
test("First to und K.-o. lassen kein Remis zu", () => {
  let t = start(
    { ...setup(2, "ko"), formats: { 1: { kind: "first", legs: 2, sets: 1 } } },
    { slots: ["1", "0"] },
  );
  assert.equal(record(t, 0, [1, 1]), t);
  assert.equal(record(t, 0, [0, 1]), t);
  assert.equal(record(t, 0, [2, 1]).finished, true);
  const odd = fixedLeague(3);
  assert.equal(start(odd, { slots: ["1", "2", "2"], helper: "1" }), odd);
});

test("Direkter Vergleich und manuelle Vergabe des zweiten Platzes", () => {
  const t = {
    ...setup(4),
    cut: 2,
    league: [
      [
        { a: "0", b: "1", score: [3, 2] },
        { a: "2", b: "3", score: [3, 0] },
      ],
      [
        { a: "2", b: "0", score: [3, 0] },
        { a: "1", b: "3", score: [3, 0] },
      ],
    ],
  };
  assert.deepEqual(
    standings(t).map((p) => p.id),
    ["2", "1", "0", "3"],
  );
  assert.deepEqual(
    standings({ ...t, priority: "direct" }).map((p) => p.id),
    ["2", "0", "1", "3"],
  );
  t.priority = "manual";
  for (const invalid of [[], ["2"], ["3"], ["0", "1"], ["1", "1"]])
    assert.equal(qualify(t, invalid), t);
  const q = qualify(t, ["1"]);
  assert.deepEqual(
    standings(q)
      .slice(0, 2)
      .map((p) => p.id),
    ["2", "1"],
  );
  assert.equal(q.tree[0][0].b, "1");
  assert.equal(qualify({ ...t, cut: 3 }).tree.length, 1);
});
