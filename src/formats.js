export const roundName = (n) =>
  ({ 1: "Finale", 2: "Halbfinale", 4: "Viertelfinale", 8: "Achtelfinale" })[
    n
  ] || "Runde der " + n * 2;
export function formatFor(t, key = t.tree?.at(-1)?.length ?? "liga") {
  return t.formats?.[key] ?? { legs: 3, sets: 1 };
}
export const kindOf = (f) => f.kind ?? (f.sets > 1 ? "sets" : "first");
export function describe(format) {
  const { legs, sets } = format;
  if (kindOf(format) === "fixed")
    return (
      legs +
      " Legs insgesamt" +
      (legs % 2 === 0 ? " · Unentschieden möglich" : "")
    );
  if (kindOf(format) === "first")
    return "First to " + legs + (legs === 1 ? " Leg" : " Legs");
  return (
    legs +
    " Gewinnlegs pro Satz · " +
    sets +
    (sets === 1 ? " Gewinnsatz" : " Gewinnsätze")
  );
}
// A set is complete when exactly one player reaches the required number of legs.
export function evaluateSets(rows, format) {
  const { legs, sets } = format;
  if (kindOf(format) === "fixed") {
    if (
      !Array.isArray(rows) ||
      rows.length !== 1 ||
      !Array.isArray(rows[0]) ||
      rows[0].length !== 2
    )
      return null;
    const [a, b] = rows[0];
    if (![a, b].every((n) => Number.isInteger(n) && n >= 0) || a + b !== legs)
      return null;
    return { done: true, totals: [a, b], wins: [Number(a > b), Number(a < b)] };
  }
  const wins = [0, 0],
    totals = [0, 0];
  if (!Array.isArray(rows) || !rows.length) return null;
  for (const row of rows) {
    if (
      wins.includes(sets) ||
      !Array.isArray(row) ||
      row.length !== 2 ||
      row.some((n) => !Number.isInteger(n) || n < 0 || n > legs) ||
      row[0] === row[1] ||
      !row.includes(legs)
    )
      return null;
    wins[row[0] === legs ? 0 : 1]++;
    totals[0] += row[0];
    totals[1] += row[1];
  }
  return { wins, totals, done: wins.includes(sets) };
}
export function formatRows(t) {
  const keys = t.mode === "ko" ? [] : ["liga"];
  if (t.mode !== "liga") {
    const n = t.mode === "mix" ? t.cut : t.players?.length;
    const count = n >= 2 ? Math.min(n, 128) : 16;
    for (let size = 2 ** Math.ceil(Math.log2(count)) / 2; size >= 1; size /= 2)
      keys.push(size);
  }
  return keys;
}
