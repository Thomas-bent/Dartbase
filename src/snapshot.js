import { formatFor, roundName } from "./formats.js";
import { played } from "./tournament.js";
export function snapshot(t) {
  const ko = !!t.tree.length;
  const rounds = ko ? t.tree : t.league;
  const round = rounds.at(-1) || [];
  const names = new Map(t.players.map((p) => [p.id, p.alias]));
  const format = formatFor(t);
  return {
    name: t.name,
    phase: t.finished
      ? "Turnier beendet"
      : !round.length
        ? "Vorbereitung"
        : ko
          ? roundName(round.length)
          : "Liga · Runde " + rounds.length,
    format,
    games: round
      .flatMap((g, index) => {
        if (!g.board || played(g)) return [];
        const id = [
          ko ? "k" : "l",
          rounds.length,
          index,
          g.board,
          format.legs,
          format.sets,
          format.kind,
          g.a,
          g.b,
        ].join(".");
        return [
          {
            id,
            index,
            board: g.board,
            extra: g.extra,
            ready: !!g.ready,
            a: names.get(g.a),
            b: names.get(g.b),
          },
        ];
      })
      .sort((a, b) => a.board - b.board),
  };
}
