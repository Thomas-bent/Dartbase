import { formatFor, evaluateSets } from "./formats.js";
import blossom from "./vendor/blossom.js";

export function shuffle(players) {
  const ids = players.map((p) => p.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}
export function game(a, b = null) {
  return { a, b, score: null };
}
export function winner(g) {
  if (!g.b) return g.a;
  if (!g.score || g.score[0] === g.score[1]) return null;
  return g.score[0] > g.score[1] ? g.a : g.b;
}
export const played = (g) => !g.b || !!g.score;
export const complete = (round) => !!round?.length && round.every(played);
export const priorities = {
  diff: "Leg-Differenz",
  direct: "Direkter Vergleich",
  buchholz: "Buchholz",
  legs: "Gewonnene Legs",
  manual: "Nur Punkte · manuelle Auswahl",
};
export function criteria(t) {
  const key = t.mode === "mix" ? t.priority : "diff";
  if (key === "manual") return [];
  return [
    ...new Set([
      Object.hasOwn(priorities, key) ? key : "diff",
      "diff",
      "buchholz",
      "legs",
    ]),
  ];
}
// Compare tied players as one group so a circular series of wins is sortable.
function directPoints(rows, rounds) {
  const groups = new Map();
  for (const p of rows) {
    if (!groups.has(p.points)) groups.set(p.points, []);
    groups.get(p.points).push(p);
  }
  const lookup = new Map(rows.map((p) => [p.id, p]));
  const met = new Map(rows.map((p) => [p.id, new Set()]));
  for (const p of rows) p.direct = 0;
  for (const g of rounds.flat()) {
    if (!g.b || !g.score || g.extra) continue;
    const a = lookup.get(g.a),
      b = lookup.get(g.b);
    if (a.points !== b.points) continue;
    met.get(a.id).add(b.id);
    met.get(b.id).add(a.id);
    const w = winner(g);
    if (w) lookup.get(w).direct += 3;
    else {
      a.direct++;
      b.direct++;
    }
  }
  for (const group of groups.values()) {
    if (group.some((p) => met.get(p.id).size !== group.length - 1))
      for (const p of group) p.direct = 0;
  }
}
export function cutoff(t, rows = standings(t)) {
  const fixed = rows.slice(0, t.cut);
  if (
    t.mode === "mix" &&
    t.priority === "manual" &&
    !t.tree.length &&
    rows[t.cut] &&
    rows[t.cut - 1]?.points === rows[t.cut].points
  ) {
    const score = rows[t.cut].points;
    const safe = rows.filter((p) => p.points > score);
    return {
      safe,
      tied: rows.filter((p) => p.points === score),
      needed: t.cut - safe.length,
    };
  }
  return { safe: fixed, tied: [], needed: 0 };
}
export function standings(t, all = false) {
  const rows = t.players.map((p, i) => ({
    ...p,
    seed: t.seed?.indexOf(p.id) ?? i,
    won: 0,
    lost: 0,
    drawn: 0,
    extras: 0,
    partners: 0,
    faced: [],
    points: 0,
    legs: 0,
    against: 0,
    diff: 0,
    opponents: [],
    history: [],
  }));
  const index = new Map(rows.map((x) => [x.id, x]));
  for (const round of all ? [...t.league, ...t.tree] : t.league) {
    for (const g of round) {
      const w = winner(g);
      if (!g.b || !g.score) continue;
      if (g.extra) {
        index.get(g.a).extras++;
        index.get(g.b).partners++;
      }
      [g.a, g.b].forEach((id, i) => {
        const x = index.get(id);
        x.faced.push(i ? g.a : g.b);
        // The helper has already played their one rated game this round.
        if (g.extra && i === 1) return;
        x.opponents.push(i ? g.a : g.b);
        const legs = g.legTotals ?? g.score;
        x.legs += legs[i];
        x.against += legs[1 - i];
        x.diff = x.legs - x.against;
        if (!w) {
          x.drawn++;
          x.points++;
          x.history.push("U");
        } else if (id === w) {
          x.won++;
          x.points += 3;
          x.history.push("S");
        } else {
          x.lost++;
          x.history.push("N");
        }
      });
    }
  }
  rows.forEach(
    (x) =>
      (x.buchholz = x.opponents.reduce(
        (sum, id) => sum + index.get(id).points,
        0,
      )),
  );
  const keys = criteria(t);
  if (keys.includes("direct")) directPoints(rows, t.league);
  const selected = new Set(t.tree[0]?.flatMap((g) => [g.a, g.b]));
  return rows.sort((a, b) => {
    if (a.points !== b.points) return b.points - a.points;
    for (const k of keys) if (a[k] !== b[k]) return b[k] - a[k];
    if (!keys.length && !all && selected.has(a.id) !== selected.has(b.id))
      return selected.has(a.id) ? -1 : 1;
    return a.seed - b.seed;
  });
}
export function swiss(t) {
  const rows = standings(t);
  let bye = [];
  if (rows.length % 2) {
    const least = Math.min(...rows.map((p) => p.extras));
    const [p] = rows.splice(
      rows.findLastIndex((p) => p.extras === least),
      1,
    );
    if (!rows.length) return [];
    const cost = (q) =>
      q.partners * 1000 +
      Math.abs(q.points - p.points) * 3 +
      20 * p.faced.filter((id) => id === q.id).length;
    const helper = rows.reduce((best, q) => (cost(q) < cost(best) ? q : best));
    bye = [{ ...game(p.id, helper.id), extra: true }];
  }
  if (!rows.length) return bye;
  // Minimum total cost over the complete round, not a greedy choice per player.
  const edges = [];
  rows.forEach((a, i) => {
    for (let j = i + 1; j < rows.length; j++) {
      const b = rows[j];
      const repeats = a.faced.filter((id) => id === b.id).length;
      const rematch = a.faced.at(-1) === b.id;
      const cost =
        110 * (a.points - b.points) ** 2 +
        1500 * repeats +
        500 * Number(rematch) +
        Math.min(120, 12 * Math.abs(a.diff - b.diff)) +
        Math.min(100, j - i) +
        (a.history.at(-1) === b.history.at(-1) ? 0 : 60);
      edges.push([i, j, cost]);
    }
  });
  const ceiling = edges.reduce((m, e) => Math.max(m, e[2]), 0) + 1;
  const pairs = blossom(
    edges.map(([i, j, c]) => [i, j, ceiling - c]),
    true,
  );
  return pairs
    .flatMap((j, i) => (j > i ? [game(rows[i].id, rows[j].id)] : []))
    .concat(bye);
}
export function bracket(ids) {
  let order = [1, 2];
  while (order.length < ids.length) {
    const sum = order.length * 2 + 1;
    order = order.flatMap((i) => [i, sum - i]);
  }
  return order.flatMap((rank, i) =>
    i % 2 ? [] : [game(ids[rank - 1], ids[order[i + 1] - 1])],
  );
}
export function firstSlots(t) {
  const ids = t.players.map((p) => p.id);
  if (t.mode === "ko") return bracket(ids).flatMap((g) => [g.a, g.b]);
  return ids;
}
export function start(t, manual) {
  const seed = shuffle(t.players);
  if (manual) {
    const { slots, helper } = manual;
    if (
      !Array.isArray(slots) ||
      slots.length !== firstSlots(t).length ||
      seed.some((id) => !slots.includes(id)) ||
      slots.some((id) => id !== null && !seed.includes(id)) ||
      new Set(slots.filter(Boolean)).size !== slots.filter(Boolean).length
    )
      return t;
    const round = [];
    for (let i = 0; i < slots.length - 1; i += 2) {
      let a = slots[i],
        b = slots[i + 1];
      if (!a && !b) return t;
      round.push(a ? game(a, b) : game(b));
    }
    if (slots.length % 2) {
      if (!seed.includes(helper) || helper === slots.at(-1)) return t;
      round.push({ ...game(slots.at(-1), helper), extra: true });
    }
    return { ...t, seed, [t.mode === "ko" ? "tree" : "league"]: [round] };
  }
  return t.mode === "ko"
    ? { ...t, seed, tree: [bracket(seed)] }
    : { ...t, seed, league: [swiss({ ...t, seed })] };
}
export function qualify(t, picks = []) {
  if (
    t.mode !== "mix" ||
    t.tree.length ||
    !complete(t.league.at(-1)) ||
    t.cut > t.players.length
  )
    return t;
  const rows = standings(t);
  const { safe, tied, needed } = cutoff(t, rows);
  if (
    !Array.isArray(picks) ||
    picks.length !== needed ||
    new Set(picks).size !== needed ||
    picks.some((id) => !tied.some((p) => p.id === id))
  )
    return t;
  const chosen = new Set([...safe.map((p) => p.id), ...picks]);
  return {
    ...t,
    tree: [bracket(rows.filter((p) => chosen.has(p.id)).map((p) => p.id))],
  };
}
export function record(t, i, score) {
  const key = t.tree.length ? "tree" : "league";
  const rounds = t[key].slice();
  const round = rounds.at(-1).slice();
  const format = formatFor(t);
  const breakdown = Array.isArray(score[0]) ? score : [score];
  const result = evaluateSets(breakdown, format);
  if (
    !round[i]?.b ||
    t.finished ||
    !result?.done ||
    (key === "tree" &&
      result.totals[0] === result.totals[1] &&
      format.sets === 1)
  )
    return t;
  if (
    round[i].extra &&
    round.some(
      (g) =>
        !g.extra && !played(g) && (g.a === round[i].b || g.b === round[i].b),
    )
  )
    return t;
  round[i] = {
    ...round[i],
    score: format.sets === 1 ? result.totals : result.wins,
    breakdown,
    finishedAt: round[i].finishedAt ?? Date.now(),
    legTotals: result.totals,
  };
  rounds[rounds.length - 1] = round;

  return schedule({
    ...t,
    [key]: rounds,
    finished: key === "tree" && round.length === 1 && complete(round),
  });
}

export function nextRound(t) {
  if (t.finished) return t;
  if (!t.tree.length) {
    if (!complete(t.league.at(-1)) || (t.limit && t.league.length >= t.limit))
      return t;
    return schedule({ ...t, league: [...t.league, swiss(t)] });
  }
  const round = t.tree.at(-1);
  if (!complete(round) || round.length === 1) return t;
  const next = round.flatMap((g, i) =>
    i % 2 ? [] : [game(winner(g), winner(round[i + 1]))],
  );
  return schedule({ ...t, tree: [...t.tree, next] });
}

// Existing assignments stay in place even when a higher-numbered board finishes first.
export function schedule(t, now = Date.now()) {
  const key = t.tree.length ? "tree" : "league";
  const round = t[key].at(-1);
  if (!round || t.finished) return t;
  const boards = t.boards ?? 2;
  const free = new Set(Array.from({ length: boards }, (_, i) => i + 1));
  const initial = !round.some((g) => g.board);
  for (const g of round) if (!played(g) && g.board) free.delete(g.board);
  const games = round.map((g) => {
    if (played(g)) return g;
    if (
      g.extra &&
      round.some(
        (other) =>
          !other.extra &&
          !played(other) &&
          (other.a === g.b || other.b === g.b),
      )
    )
      return { ...g, board: undefined, ready: false, calledAt: undefined };
    if (g.board <= boards && g.board > 0)
      return g.ready && g.calledAt == null ? { ...g, calledAt: now } : g;
    const board = free.values().next().value;
    free.delete(board);
    const ready = !!board && !initial;
    return { ...g, board, ready, calledAt: ready ? now : undefined };
  });
  return { ...t, [key]: [...t[key].slice(0, -1), games] };
}
export function begin(t, i) {
  const key = t.tree.length ? "tree" : "league";
  const rounds = t[key].slice();
  rounds[rounds.length - 1] = rounds
    .at(-1)
    .map((g, j) =>
      j === i && g.ready ? { ...g, ready: false, calledAt: undefined } : g,
    );
  return { ...t, [key]: rounds };
}

export function deadline(t, g) {
  const delay = t.autoStart ?? 60;
  return delay > 0 && g.ready && g.board && !played(g) && g.calledAt != null
    ? g.calledAt + delay * 1000
    : Infinity;
}
export function nextDeadline(t) {
  if (t.finished) return Infinity;
  const games = (t.tree.length ? t.tree : t.league).at(-1) ?? [];
  return Math.min(...games.map((g) => deadline(t, g)));
}
export function startDue(t, now = Date.now()) {
  if (nextDeadline(t) > now) return t;
  const key = t.tree.length ? "tree" : "league";
  const games = t[key]
    .at(-1)
    .map((g) =>
      deadline(t, g) <= now ? { ...g, ready: false, calledAt: undefined } : g,
    );
  return { ...t, [key]: [...t[key].slice(0, -1), games] };
}
