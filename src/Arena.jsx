import { Countdown } from "./Countdown";
import { formatFor, describe, roundName } from "./formats.js";
import React, { useEffect, useState } from "react";
import {
  Trophy,
  ArrowRight,
  Smartphone,
  Target,
  Maximize,
  Minimize,
  Play,
  Pencil,
  ListOrdered,
  GitFork,
  Megaphone,
  X,
  Settings,
} from "lucide-react";
import { standings, winner, complete, played, cutoff } from "./tournament";
import RoundList, { PairRow } from "./RoundList";
import "./arena.css";

const color = (n) =>
  ["#39ee9e", "#ff596c", "#60bdff", "#ffc54a", "#c28aff"][n - 1] ||
  "hsl(" + ((n * 137) % 360) + " 88% 68%)";
export function Badge({ board, compact }) {
  return (
    <span
      className="boardBadge"
      title={"Board " + board}
      style={{ "--tone": color(board) }}
    >
      <i />
      {compact ? "B" : "Board "}
      {board}
    </span>
  );
}
export function liveBoards(t) {
  const map = {};
  for (const g of (t.tree.length ? t.tree : t.league).at(-1) || []) {
    if (g.board && !g.ready && !played(g)) map[g.a] = map[g.b] = g.board;
  }
  return map;
}
export function Graph({ t, byId }) {
  const size = t.tree[0].length,
    cols = Math.log2(size) + 1;
  const split = size >= 32,
    compact = size >= 8;
  const w = 198,
    h = compact ? 54 : 90,
    space = 26,
    box = compact ? 46 : 70;
  const width = (split ? 2 * cols - 1 : cols) * (w + space) - space,
    height = (split ? size / 2 : size) * h + 35;
  const lines = [],
    nodes = [];
  for (let i = 0; i < cols; i++) {
    const count = size / 2 ** i,
      left = i * (w + space);
    for (const right of split && count > 1 ? [false, true] : [false]) {
      const x = right ? width - w - left : left;
      nodes.push(
        <text
          key={"r" + x}
          x={x}
          y={18}
          fill="#ced9f3"
          fontSize="14"
          fontWeight="650"
        >
          {roundName(count)}
        </text>,
      );
      const perSide = split && count > 1 ? count / 2 : count;
      for (let pos = 0; pos < perSide; pos++) {
        const j = right ? pos + perSide : pos;
        const y = 35 + ((pos + 0.5) * (height - 35)) / perSide;
        const match = t.tree[i]?.[j];
        const live = match && !winner(match) && match.board && !match.ready;
        if (i < cols - 1) {
          const delta =
            split && count === 2 ? 0 : ((j % 2 ? -1 : 1) * h * 2 ** i) / 2;
          const dx = ((right ? -1 : 1) * space) / 2;
          lines.push(
            <path
              key={i + "-" + j}
              d={`M${right ? x : x + w} ${y}h${dx}v${delta}h${dx}`}
              stroke={match && winner(match) ? "#baf459" : "#667596"}
              strokeWidth="2"
              fill="none"
            />,
          );
        }
        nodes.push(
          <g key={i + "-" + j} transform={`translate(${x},${y})`}>
            <rect
              x="1"
              y={-box / 2}
              width={w - 2}
              height={box}
              rx="9"
              stroke={live ? color(match.board) : "#405273"}
              fill={match ? "#1a2a46" : "#0d1930"}
              strokeWidth="1.6"
            />
            <path d={"M1 0H" + (w - 1)} stroke="#384c6b" />
            {[0, 1].map((k) => {
              const id = match
                ? k
                  ? match.b
                  : match.a
                : winner(t.tree[i - 1]?.[j * 2 + k] || {});
              const name = id
                ? byId[id].alias
                : match
                  ? "Freilos"
                  : "Sieger Spiel " + (2 * j + k + 1);
              const win = id && match && winner(match) === id;
              return (
                <g
                  key={k}
                  transform={
                    "translate(0," + (5 + ((k ? 1 : -1) * box) / 4) + ")"
                  }
                  fill={win ? "#cbfa60" : id ? "white" : "#899aba"}
                  fontSize="14"
                  fontWeight={win ? 750 : 500}
                >
                  <title>{name}</title>
                  <text x="10">
                    {name.length > 17 ? name.slice(0, 16) + "…" : name}
                  </text>
                  <text x={w - 11} textAnchor="end">
                    {match?.score?.[k] ?? "–"}
                  </text>
                </g>
              );
            })}
          </g>,
        );
      }
    }
  }
  return (
    <div className="graph" style={{ "--ratio": width + "/" + height }}>
      <svg
        role="img"
        aria-label="K.-o.-Turnierbaum"
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid meet"
      >
        {lines}
        {nodes}
      </svg>
    </div>
  );
}
function Ranking({ t }) {
  const boards = liveBoards(t);
  const rows = standings(t);
  const { safe, tied } = cutoff(t, rows);
  return (
    <div className="rankScroll">
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Spieler</th>
            <th>Sp.</th>
            <th>S</th>
            <th title="Unentschieden">U</th>
            <th>N</th>
            <th>Legs</th>
            <th>Diff.</th>
            <th>Pkt.</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p, i) => (
            <tr
              key={p.id}
              className={
                t.mode === "mix" && i + 1 === safe.length ? "cutline" : ""
              }
            >
              <td>{tied.includes(p) ? safe.length + 1 + "=" : i + 1}</td>
              <td>
                <div className="row">
                  <b>{p.alias}</b>
                  {boards[p.id] && <Badge compact board={boards[p.id]} />}
                </div>
              </td>
              <td>{p.won + p.drawn + p.lost}</td>
              <td>{p.won}</td>
              <td>{p.drawn}</td>
              <td>{p.lost}</td>
              <td>
                {p.legs}:{p.against}
              </td>
              <td>
                {p.diff > 0 ? "+" : ""}
                {p.diff}
              </td>
              <td>{p.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export default function Arena({
  t,
  byId,
  score,
  startGame,
  actions,
  champ,
  exit,
  settings,
  audience = false,
  phone,
  pair,
}) {
  const [full, setFull] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const change = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  const ko = t.tree.length > 0,
    round = (ko ? t.tree : t.league).at(-1) || [];
  const open = round
    .map((g, index) => ({ ...g, index }))
    .filter((g) => !played(g));
  const recent = !ko && t.layout === "recent";
  const graphOnly = ko && t.hideKoGames;
  const entire = !ko && t.layout === "round";
  const listProps = { t, round, byId, score, startGame, audience, color };
  const playing = open.filter((g) => g.board).sort((a, b) => a.board - b.board);
  const queue = open.filter((g) => !g.board);
  const call = playing
    .filter((g) => g.ready)
    .map(
      (g) =>
        "Board " +
        g.board +
        " · " +
        byId[g.a].alias +
        " gegen " +
        byId[g.b].alias,
    )
    .join("   /   ");
  const bye = round.filter((g) => !g.b);
  const done = complete(round);
  const games = round.filter((g) => g.b);
  return (
    <div className={audience ? "arena audience" : "arena"}>
      <div className="arenaHead row">
        <Target />
        <div>
          <small>
            DARTBASE &nbsp; / &nbsp;{" "}
            {ko
              ? roundName(round.length)
              : round.length
                ? "Liga · Runde " + t.league.length
                : "Vorbereitung"}
          </small>
          <h1>{t.name}</h1>
          {round.length > 0 && (
            <div className="arenaFormat">{describe(formatFor(t))}</div>
          )}
        </div>
        <div className="end row">
          {!audience && pair && (
            <button
              aria-label="Handy verbinden"
              title="Handy verbinden"
              style={{
                color: phone.error
                  ? "#ff785f"
                  : phone.session
                    ? "var(--lime)"
                    : undefined,
              }}
              onClick={pair}
            >
              <Smartphone />
            </button>
          )}
          {!audience && (
            <button aria-label="Turniereinstellungen" onClick={settings}>
              <Settings />
            </button>
          )}
          {(!audience || !full) && document.fullscreenEnabled && (
            <button
              aria-label={full ? "Vollbild beenden" : "Vollbild starten"}
              onClick={() =>
                (full
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen()
                ).catch(() => {})
              }
            >
              {full ? <Minimize /> : <Maximize />}
            </button>
          )}
          {!audience && (
            <button aria-label="Turnieransicht schließen" onClick={exit}>
              <X />
            </button>
          )}
        </div>
      </div>
      <div
        role="status"
        className={"row call " + (!call && !champ ? "quiet" : "")}
      >
        {champ ? (
          <>
            <Trophy />
            Turniersieg · {champ.alias}
          </>
        ) : call ? (
          <>
            <Megaphone />
            {call}
          </>
        ) : done ? (
          "Runde abgeschlossen"
        ) : round.length ? (
          <>
            {games.length - open.length} von {games.length} Spielen beendet{" "}
            <span className="meter">
              <i
                style={{
                  width:
                    (100 * (games.length - open.length)) / games.length + "%",
                }}
              />
            </span>
          </>
        ) : (
          "Turnier noch nicht gestartet"
        )}
        <div className="end row wrap">{actions}</div>
      </div>
      <div
        className={
          "arenaBody " + (ko ? "isKO" : "") + (graphOnly ? " graphOnly" : "")
        }
      >
        {!graphOnly && (
          <section className={"leftSide " + (recent ? "withHistory" : "")}>
            <div className="row arenaTitle">
              <Target />
              <h2>{entire ? "Alle Spiele dieser Runde" : "Aktive Spiele"}</h2>
              <small className="end">
                {playing.length} / {t.boards ?? 2} Boards
              </small>
            </div>
            {entire ? (
              <RoundList {...listProps} />
            ) : (
              <div className="laneScroll">
                <div className={audience ? "audienceBoards" : undefined}>
                  {playing.map((g) => (
                    <article key={g.index} style={{ "--tone": color(g.board) }}>
                      <div className="row">
                        {g.ready ? (
                          <b>
                            Board {g.board} · Bereit
                            <Countdown g={g} t={t} />
                          </b>
                        ) : (
                          <Badge board={g.board} />
                        )}
                        {!audience && (
                          <button
                            className="end"
                            onClick={() =>
                              g.ready ? startGame(g.index) : score(g.index)
                            }
                          >
                            {g.ready ? (
                              <>
                                <Play />
                                Spiel starten
                              </>
                            ) : (
                              <>
                                <Pencil />
                                Ergebnis eintragen
                              </>
                            )}
                          </button>
                        )}
                      </div>
                      {g.extra && (
                        <small>
                          Zusatzspiel · Wertung nur für {byId[g.a].alias}
                        </small>
                      )}
                      <div className="duel">
                        {[g.a, g.b].map((id, i) => (
                          <React.Fragment key={id}>
                            {i === 1 && <em>vs</em>}
                            <div>
                              <b>{byId[id].alias}</b>
                              {!audience && <small>{byId[id].name}</small>}
                            </div>
                          </React.Fragment>
                        ))}
                      </div>
                    </article>
                  ))}
                  {!playing.length && (
                    <p>
                      {done
                        ? "Alle Spiele dieser Runde sind beendet."
                        : "Keine aktiven Spiele"}
                    </p>
                  )}
                </div>
                <div className="row arenaTitle">
                  <ListOrdered />
                  <h2>{recent ? "Als Nächstes" : "Warteliste"}</h2>
                  <small className="end">{queue.length} offen</small>
                </div>
                <div
                  className={
                    recent ? "nextTwo" : audience ? "audienceQueue" : undefined
                  }
                >
                  {(recent ? queue.slice(0, 2) : queue).map((g, i) => (
                    <PairRow key={g.index} g={g} byId={byId} number={i + 1} />
                  ))}
                  {!queue.length && <p>Keine weiteren Paarungen</p>}
                  {bye.map((g) => (
                    <p key={g.a}>Freilos · {byId[g.a].alias}</p>
                  ))}
                </div>
                {recent && (
                  <>
                    <div className="row arenaTitle">
                      <h2>Letzte Ergebnisse</h2>
                    </div>
                    <RoundList {...listProps} recent />
                  </>
                )}
                {!recent && !audience && games.some((g) => g.score) && (
                  <details>
                    <summary>Abgeschlossene Spiele</summary>
                    {round.map(
                      (g, i) =>
                        g.score && (
                          <button
                            key={i}
                            disabled={t.finished}
                            onClick={() => score(i)}
                          >
                            {byId[g.a].alias} {g.score.join(" : ")}{" "}
                            {g.breakdown?.length > 1 ? "Sätze" : ""}{" "}
                            {byId[g.b].alias}
                          </button>
                        ),
                    )}
                  </details>
                )}
              </div>
            )}
          </section>
        )}
        <section className="rightSide">
          <div className="row arenaTitle">
            {ko ? <GitFork /> : <Trophy />}
            <h2>{ko ? "Turnierbaum" : "Live-Tabelle"}</h2>
            <small className="end">
              {ko ? "K. o." : t.players.length + " Spieler"}
            </small>
          </div>
          {ko ? <Graph t={t} byId={byId} /> : <Ranking t={t} />}
        </section>
      </div>
    </div>
  );
}
