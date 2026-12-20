import React, { useState } from "react";
import {
  describe,
  kindOf,
  formatRows,
  formatFor,
  roundName,
  evaluateSets,
} from "./formats.js";

export function Rules({ t, change }) {
  return (
    <section className="rules">
      <h3>Siegbedingungen</h3>
      <p>
        Bei „First to“ gewinnt, wer zuerst die gewählte Legzahl erreicht. Eine
        feste Legzahl erlaubt bei Gleichstand ein Remis.
      </p>
      {formatRows(t).map((k) => {
        const label = k === "liga" ? "Liga" : roundName(k);
        const v = formatFor(t, k),
          kind = kindOf(v);
        const played =
          k === "liga" ? t.league?.flat() : t.tree?.find((r) => r.length === k);
        const locked = t.finished || played?.some((g) => g.score);
        const setRule = (patch) =>
          change({ formats: { ...t.formats, [k]: { ...v, ...patch } } });
        return (
          <fieldset className="gameRule" key={k} disabled={locked}>
            <legend>{label}</legend>
            <select
              aria-label={label + " Spielmodus"}
              value={kind}
              onChange={(e) =>
                setRule({
                  kind: e.target.value,
                  sets: e.target.value === "sets" ? 2 : 1,
                  legs: e.target.value === "fixed" ? 2 : v.legs,
                })
              }
            >
              <option value="first">First to</option>
              {k === "liga" && <option value="fixed">Feste Legzahl</option>}
              <option value="sets">Sätze</option>
            </select>
            {(kind === "sets" ? ["legs", "sets"] : ["legs"]).map((field) => (
              <label key={field}>
                {field === "sets"
                  ? "Gewinnsätze"
                  : kind === "fixed"
                    ? "Legs gesamt"
                    : kind === "first"
                      ? "Gewinnlegs"
                      : "Legs je Satz"}
                <input
                  type="number"
                  aria-label={
                    label + (field === "sets" ? " Gewinnsätze" : " Gewinnlegs")
                  }
                  required
                  min={kind === "fixed" ? 2 : 1}
                  max="99"
                  value={v[field]}
                  onChange={(e) =>
                    setRule({
                      [field]:
                        e.target.value === "" ? "" : Number(e.target.value),
                    })
                  }
                />
              </label>
            ))}
          </fieldset>
        );
      })}
      {t.mode !== "ko" && (
        <>
          <p>3 Punkte für einen Sieg, 1 für ein Remis, 0 bei Niederlage.</p>
          <label>
            Vorrundenanzeige
            <select
              value={t.layout ?? "classic"}
              onChange={(e) => change({ layout: e.target.value })}
            >
              <option value="classic">Aktive Spiele und Warteliste</option>
              <option value="recent">Nächste zwei und letzte Ergebnisse</option>
              <option value="round">Komplette Runde mit Markierung</option>
            </select>
          </label>
        </>
      )}
      {t.seed && (
        <small>
          Nach dem ersten Ergebnis der jeweiligen Phase sind ihre Regeln
          festgelegt.
        </small>
      )}
    </section>
  );
}

export function Score({ g, byId, save, format }) {
  const fixed = kindOf(format) === "fixed";
  const sets = kindOf(format) === "sets";
  const [rows, setRows] = useState(() =>
    (g.breakdown ?? [g.score ?? ["", ""]]).map((row) => row.map(String)),
  );
  const parse = (rs) =>
    rs.map((r) => r.map((x) => (x === "" ? null : Number(x))));
  const result = evaluateSets(parse(rows), format);
  function edit(i, j, value) {
    const next = rows.map((row) => [...row]);
    next[i][j] = value;
    // Preserve previously entered sets unless a correction ends the match earlier.
    for (let k = i + 1; k <= next.length; k++) {
      if (evaluateSets(parse(next.slice(0, k)), format)?.done) {
        next.length = k;
        break;
      }
    }
    const progress = evaluateSets(parse(next), format);
    if (progress && !progress.done) next.push(["", ""]);
    setRows(next);
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (result?.done) save(parse(rows));
      }}
    >
      <p>{describe(format)}</p>
      {g.extra && (
        <p>
          Dieses Zusatzspiel zählt nur für <b>{byId[g.a].alias}</b>.
        </p>
      )}
      {fixed && format.legs <= 6 && (
        <div className="quickScores">
          {Array.from({ length: format.legs + 1 }, (_, i) => (
            <button
              type="button"
              key={i}
              onClick={() => setRows([[String(format.legs - i), String(i)]])}
            >
              {format.legs - i} : {i}
            </button>
          ))}
        </div>
      )}
      <div className="setGrid">
        <small>Legs</small>
        {[g.a, g.b].map((id) => (
          <b key={id}>{byId[id].alias}</b>
        ))}
        {rows.map((row, i) => (
          <React.Fragment key={i}>
            <small>{sets ? "Satz " + (i + 1) : "Stand"}</small>
            {row.map((v, j) => (
              <input
                key={j}
                aria-label={
                  (sets ? "Satz " + (i + 1) : "Legs") +
                  " · " +
                  byId[j ? g.b : g.a].alias
                }
                name="legs"
                type="number"
                min="0"
                max={format.legs}
                inputMode="numeric"
                required
                value={v}
                onChange={(e) => edit(i, j, e.target.value)}
              />
            ))}
          </React.Fragment>
        ))}
      </div>
      {!result &&
        rows.some(
          (r) => r.every((v) => v !== "") && !evaluateSets(parse([r]), format),
        ) && (
          <p role="alert">
            {fixed
              ? "Zusammen müssen es genau " + format.legs + " Legs sein."
              : "Genau ein Spieler muss " + format.legs + " Legs erreichen."}
          </p>
        )}
      {result?.done && result.wins[0] === result.wins[1] ? (
        <p role="status">Unentschieden · {result.totals.join(" : ")}</p>
      ) : (
        result?.done && (
          <p role="status">
            <b>{byId[result.wins[0] > result.wins[1] ? g.a : g.b].alias}</b>{" "}
            gewinnt{" "}
            {format.sets > 1
              ? result.wins.join(" : ") + " nach Sätzen"
              : result.totals.join(" : ") + " nach Legs"}
            .
          </p>
        )
      )}
      <button disabled={!result?.done} className="primary full">
        Ergebnis speichern
      </button>
    </form>
  );
}
