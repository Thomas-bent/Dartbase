import React, { useEffect, useRef } from "react";
import { Countdown } from "./Countdown";

export function PairRow({ g, number, byId, onClick }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      className={"row pairLine " + (g.score ? "fixture resultLine" : "waiting")}
      onClick={onClick}
    >
      <small>{number}</small>
      <span>{byId[g.a].alias}</span>
      {g.score ? <b>{g.score.join(" : ")}</b> : <small>vs</small>}
      <span>{byId[g.b].alias}</span>
      {g.extra && <small>Wertung nur für {byId[g.a].alias}</small>}
    </Tag>
  );
}
export default function RoundList({
  round,
  t,
  byId,
  score,
  startGame,
  audience,
  color,
  recent = false,
}) {
  const ref = useRef(null);
  const active = round
    .map((g) => (g.board && !g.score ? g.board : 0))
    .join(",");
  useEffect(() => {
    const box = ref.current;
    const current = box.querySelector(".onBoard");
    if (current && !recent)
      box.scrollTo({
        top: Math.max(0, current.offsetTop - box.clientHeight / 3),
        behavior: "smooth",
      });
    else if (recent) box.scrollTop = 0;
    else if (round.length && round.every((g) => g.score || !g.b))
      box.scrollTop = box.scrollHeight;
  }, [active, recent]);
  const list = round.map((g, index) => ({ ...g, index }));
  const items = recent
    ? list
        .filter((g) => g.score)
        .sort(
          (a, b) =>
            (b.finishedAt || 0) - (a.finishedAt || 0) || b.index - a.index,
        )
    : list;
  return (
    <div
      ref={ref}
      className={"roundRows " + (recent ? "recentRows" : "allRows")}
    >
      {!items.length && (
        <p>{recent ? "Noch keine Ergebnisse" : "Noch keine Paarungen"}</p>
      )}
      {items.map((g) => {
        const live = g.board && !g.score && g.b;
        const clickable = !audience && !t.finished && g.b && (live || g.score);
        if (recent)
          return (
            <PairRow
              key={g.index}
              g={g}
              number={g.index + 1}
              byId={byId}
              onClick={clickable ? () => score(g.index) : undefined}
            />
          );
        const Tag = clickable ? "button" : "div";
        return (
          <Tag
            key={g.index}
            className={
              "fixture " + (live ? "onBoard" : g.score ? "settled" : "")
            }
            style={live ? { "--tone": color(g.board) } : undefined}
            onClick={
              clickable
                ? () => (g.ready ? startGame(g.index) : score(g.index))
                : undefined
            }
          >
            <small>{g.index + 1}</small>
            <span>{byId[g.a].alias}</span>
            <b>{g.score ? g.score.join(" : ") : "vs"}</b>
            <span>{g.b ? byId[g.b].alias : "Freilos"}</span>
            {live ? (
              <strong>
                Board {g.board}
                {g.ready ? (
                  <>
                    <Countdown t={t} g={g} />
                    {!audience && "Starten"}
                  </>
                ) : !audience ? (
                  " · Ergebnis"
                ) : (
                  ""
                )}
              </strong>
            ) : (
              <small>
                {g.score
                  ? g.score[0] === g.score[1]
                    ? "Remis"
                    : "Endstand"
                  : "Wartet"}
              </small>
            )}
            {g.extra && (
              <small className="extraRow">
                Zusatzspiel · Wertung nur für {byId[g.a].alias}
              </small>
            )}
          </Tag>
        );
      })}
    </div>
  );
}
