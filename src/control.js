import {
  record,
  begin,
  qualify,
  priorities,
  start,
  complete,
  nextRound,
  schedule,
  played,
} from "./tournament.js";
import { formatRows, formatFor } from "./formats.js";

const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
const text = (v, n) =>
  typeof v === "string" && v.trim().length > 0 && v.length <= n;

// An operator submits a single action. The host applies it to its own tournament.
export function applyControl(t, action) {
  const { kind, index } = action;
  const round = (t.tree.length ? t.tree : t.league).at(-1);
  const match = round?.[index];
  const done = !t.tree.length && complete(round);
  if (t.finished && kind !== "player" && kind !== "settings") return t;
  switch (kind) {
    case "start":
      if (
        !t.seed &&
        t.players.length >= 2 &&
        (t.mode !== "mix" || t.players.length >= t.cut)
      ) {
        const next = start(t, action.manual);
        return next === t ? t : schedule(next);
      }
      break;
    case "next":
      return nextRound(t);
    case "qualify":
      if (done && t.mode === "mix") {
        const next = qualify(t, action.picks);
        return next === t ? t : schedule(next);
      }
      break;
    case "finish":
      if (done && t.mode === "liga") return { ...t, finished: true };
      break;
    case "begin":
      if (match?.ready && !played(match)) return begin(t, index);
      break;
    case "score":
      if (match?.board && !match.ready && Array.isArray(action.rows))
        return record(t, index, action.rows);
      break;
    case "roster": {
      if (
        t.seed ||
        !Array.isArray(action.players) ||
        !action.players.length ||
        action.players.length > 128
      )
        return t;
      let next = t;
      for (const player of action.players) {
        if (!player || next.players.some((p) => p.id === player.id)) return t;
        const result = applyControl(next, { kind: "player", player });
        if (result === next) return t;
        next = result;
      }
      return next;
    }
    case "player": {
      const { id, name, alias } = action.player;
      if (
        !text(id, 64) ||
        !/^[a-zA-Z0-9-]+$/.test(id) ||
        !text(name, 45) ||
        !text(alias, 35) ||
        t.players.some(
          (p) => p.id !== id && p.alias.toLowerCase() === alias.toLowerCase(),
        )
      )
        break;
      const p = { id, name, alias };
      if (t.players.some((q) => q.id === id))
        return { ...t, players: t.players.map((q) => (q.id === id ? p : q)) };
      if (!t.seed && t.players.length < 128)
        return { ...t, players: [...t.players, p] };
      break;
    }
    case "remove":
      if (!t.seed && t.players.some((p) => p.id === action.id))
        return { ...t, players: t.players.filter((p) => p.id !== action.id) };
      break;
    case "settings": {
      const { name, boards, autoStart, mode, limit, cut, formats } =
        action.values;
      if (
        !text(name, 70) ||
        !["ko", "mix", "liga"].includes(mode) ||
        (t.seed && t.mode !== mode)
      )
        break;
      if (
        !integer(boards, 1, 64) ||
        !integer(autoStart, 0, 86400) ||
        !integer(limit, 0, Number.MAX_SAFE_INTEGER) ||
        !integer(cut, 2, 128)
      )
        break;
      if (
        (mode === "mix" && t.seed && cut > t.players.length) ||
        (limit && limit < t.league.length)
      )
        break;
      if (t.tree.length && (cut !== (t.cut ?? 8) || limit !== (t.limit ?? 0)))
        break;
      if (round?.some((g) => g.board > boards && !played(g) && !g.ready)) break;
      const priority = action.values.priority ?? t.priority ?? "diff";
      if (
        typeof priority !== "string" ||
        !Object.hasOwn(priorities, priority) ||
        (t.tree.length && priority !== (t.priority ?? "diff"))
      )
        break;
      const layout = action.values.layout ?? t.layout ?? "classic";
      const hideKoGames = action.values.hideKoGames ?? t.hideKoGames ?? false;
      if (typeof hideKoGames !== "boolean") break;
      if (!["classic", "recent", "round"].includes(layout)) break;
      const next = {
        ...t,
        layout,
        hideKoGames,
        priority,
        name,
        boards,
        autoStart,
        mode,
        limit,
        cut,
        formats: {},
      };
      for (const key of formatRows(next)) {
        const { legs, sets, kind } = formatFor({ formats }, key);
        if (
          kind !== undefined &&
          (!["first", "fixed", "sets"].includes(kind) ||
            (kind === "fixed" && key !== "liga") ||
            (kind !== "sets" && sets !== 1))
        )
          return t;
        if (!integer(legs, 1, 99) || !integer(sets, 1, 99)) return t;
        const played =
          key === "liga"
            ? t.league.flat()
            : t.tree.find((r) => r.length === key);
        next.formats[key] = played?.some((g) => g.score)
          ? formatFor(t, key)
          : { legs, sets, kind };
      }
      return schedule(next);
    }
  }
  return t;
}
