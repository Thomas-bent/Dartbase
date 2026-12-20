import { Theme, Priority, Qualifiers, Directory, orderText } from "./Options";
import { directory, initialProfiles, editProfiles } from "./profiles.js";
import { cutoff } from "./tournament.js";
import ServerApp, { exportLocal } from "./ServerApp";
import { LocalDisplay, Remote, openDisplay } from "./Display";
import { applyControl } from "./control";
import { Projector, Laptop } from "lucide-react";
import { Connect, useConnection } from "./Connection";
import { Smartphone } from "lucide-react";
import { Countdown, useAutoStart } from "./Countdown";
import { Graph } from "./Arena";
import { startDue } from "./tournament.js";
import { Score, Rules } from "./Scoring";
import { formatFor, describe } from "./formats.js";
import { withExample } from "./example.js";
import Arena, { Badge, liveBoards } from "./Arena";
import { schedule } from "./tournament";
import { Monitor } from "lucide-react";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Plus,
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  Trophy,
  Users,
  CheckCheck,
  HelpCircle,
  X,
  Settings,
  GitFork,
  ListOrdered,
  Layers,
  ChevronRight,
  UserPlus,
  Pencil,
  Trash2,
  Play,
  Target,
  CalendarDays,
  Check,
} from "lucide-react";
import "@fontsource-variable/inter";
import "./style.css";
import Artwork from "./Artwork";
import { standings, complete, winner, played } from "./tournament";
import Pairings from "./Pairings";

const modes = {
  liga: {
    name: "Liga",
    icon: ListOrdered,
    text: "Jede Runde gegen Gegner mit ähnlicher Bilanz. Spiele mit Rundenlimit oder offen.",
  },
  ko: {
    name: "Turnierbaum",
    icon: GitFork,
    text: "Direkt ins K. o. Wer gewinnt, zieht in die nächste Runde ein – bis zum Finale.",
  },
  mix: {
    name: "Liga + Turnierbaum",
    icon: Layers,
    text: "Erst Punkte sammeln, dann spielen die Besten der Liga im K. o. um den Titel.",
  },
};
const uid = () =>
  crypto.randomUUID?.() ??
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
const empty = {
  name: "",
  mode: "liga",
  limit: 0,
  cut: 8,
  formats: { liga: { kind: "fixed", legs: 2, sets: 1 } },
};
const key = "dartbase.v1";
function read() {
  try {
    const db = withExample(
      JSON.parse(localStorage.getItem(key)) || { list: [], active: null },
    );
    return {
      ...db,
      profiles: db.profiles ?? initialProfiles(db.list),
      list: db.list.map((t) => startDue(schedule(t))),
    };
  } catch {
    return null;
  }
}
function Modal({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <div className="row">
        <h2>{title}</h2>
        <button className="icon end" aria-label="Schließen" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function ModeIcon({ mode }) {
  const Icon = modes[mode].icon;
  return (
    <span className={"symbol " + mode}>
      <Icon size={24} />
    </span>
  );
}
function SettingsForm({ initial, save }) {
  const [v, set] = useState(initial);
  const change = (patch) => set({ ...v, ...patch });
  const locked = !!v.seed;
  const minBoards = Math.max(
    1,
    ...Object.values(
      liveBoards(initial.tree ? initial : { tree: [], league: [] }),
    ),
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (v.name.trim())
          save({
            ...v,
            formats: Object.fromEntries(
              Object.entries(v.formats ?? {}).filter(([, f]) =>
                [f.legs, f.sets].every(
                  (n) => Number.isInteger(n) && n >= 1 && n <= 99,
                ),
              ),
            ),
            boards: Number(v.boards ?? 2),
            autoStart: Number(v.autoStart ?? 60),
            limit: Number(v.limit ?? 0),
            cut: v.cut ?? 8,
            name: v.name.trim(),
          });
      }}
    >
      <label>
        Turniername
        <input
          required
          maxLength={70}
          pattern=".*\S.*"
          placeholder="z. B. Wintercup"
          value={v.name}
          onChange={(e) => change({ name: e.target.value })}
        />
      </label>
      <label>
        Anzahl der Boards
        <input
          type="number"
          min={minBoards}
          max="64"
          required
          disabled={v.finished}
          value={v.boards ?? 2}
          onChange={(e) => change({ boards: e.target.value })}
        />
      </label>
      <label>
        Automatischer Start nach Aufruf (Sekunden)
        <input
          type="number"
          disabled={v.finished}
          required
          min="0"
          max="86400"
          value={v.autoStart ?? 60}
          onChange={(e) => change({ autoStart: e.target.value })}
        />
      </label>
      <small>
        60 Sekunden entsprechen einer Minute. Mit 0 startest du nur manuell.
      </small>
      <fieldset disabled={locked}>
        <legend>Spielmodus</legend>
        {Object.entries(modes).map(([id, m]) => (
          <button
            type="button"
            className={"option " + (id === v.mode ? "chosen" : "")}
            key={id}
            onClick={() => change({ mode: id })}
          >
            <ModeIcon mode={id} />
            {m.name}
            {id === v.mode && <Check className="end" />}
          </button>
        ))}
      </fieldset>
      {v.mode !== "ko" && (
        <>
          <label>
            Ligarunden
            <select
              disabled={!!v.tree?.length || v.finished}
              value={v.limit !== 0 ? "fixed" : "open"}
              onChange={(e) =>
                change({
                  limit:
                    e.target.value === "open"
                      ? 0
                      : Math.max(5, v.league?.length || 0),
                })
              }
            >
              <option value="open">Open End</option>
              <option value="fixed">Feste Rundenzahl</option>
            </select>
          </label>
          {v.limit !== 0 && (
            <label>
              Rundenzahl
              <input
                aria-label="Rundenzahl"
                type="number"
                required
                disabled={!!v.tree?.length || v.finished}
                min={v.league?.length || 1}
                value={v.limit}
                onChange={(e) => change({ limit: e.target.value })}
              />
            </label>
          )}
        </>
      )}
      {v.mode === "mix" && (
        <label>
          Spieler in der K.-o.-Runde
          <input
            required
            disabled={!!v.tree?.length}
            type="number"
            min="2"
            max={locked ? v.players.length : 128}
            value={v.cut}
            onChange={(e) =>
              change({
                cut: e.target.value === "" ? "" : Number(e.target.value),
              })
            }
          />
        </label>
      )}
      {v.mode === "mix" && <Priority t={v} change={change} />}
      {v.mode !== "liga" && (
        <>
          <label className="row pick koDisplay">
            <input
              type="checkbox"
              checked={!!v.hideKoGames}
              onChange={(e) => change({ hideKoGames: e.target.checked })}
            />
            Aktive Spiele im K.-o.-Modus ausblenden
          </label>
          <small>
            Der Turnierbaum nutzt die volle Breite der Turnieransicht und des
            Beamers. Ergebnisse kannst du im Reiter „Turnierbaum“ oder per Handy
            eingeben.
          </small>
        </>
      )}
      <Rules t={v} change={change} />
      <button className="primary full">
        {initial.id ? "Speichern" : "Turnier anlegen"}
        <ArrowRight />
      </button>
    </form>
  );
}
function Home({ list, create, open, load, manage, remove }) {
  const [browse, show] = useState(false);
  const [target, select] = useState(null);
  const [busy, setBusy] = useState(false);
  const cancel = () => {
    if (!busy) select(null);
  };
  return (
    <main>
      {target && (
        <Modal title="Turnier löschen?" close={cancel}>
          <h3>{target.name}</h3>
          <p>
            Alle Spiele und Ergebnisse dieses Turniers werden dauerhaft gelöscht
            und zählen nicht mehr zur Statistik. Gespeicherte Spielerprofile
            bleiben erhalten.
          </p>
          <button className="light full" disabled={busy} onClick={cancel}>
            Abbrechen
          </button>
          <button
            className="danger full"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await remove(target);
              } finally {
                setBusy(false);
                select(null);
              }
            }}
          >
            <Trash2 />
            Turnier löschen
          </button>
        </Modal>
      )}
      {browse && (
        <Modal title="Spielerverzeichnis" close={() => show(false)}>
          <Directory load={load} manage={manage} PlayerForm={PlayerForm} />
        </Modal>
      )}
      <div className="row title wrap">
        <h1>Meine Turniere</h1>
        <button className="light end" onClick={() => show(true)}>
          <Users />
          Spielerverzeichnis
        </button>
        {!!list.length && (
          <button className="primary" onClick={() => create("liga")}>
            <Plus />
            Neues Turnier
          </button>
        )}
      </div>
      {!list.length ? (
        <section className="hero">
          <Artwork />
          <div>
            <div className="eyebrow">
              <span /> DARTS TURNIERMANAGER
            </div>
            <h2>Dein erstes Turnier</h2>
            <p>
              Lege den Modus fest, füge deine Spieler hinzu und lass die
              Paarungen automatisch berechnen.
            </p>
            <button className="lime" onClick={() => create("liga")}>
              <Plus />
              Neues Turnier
            </button>
          </div>
        </section>
      ) : (
        <div className="cards">
          {list.map((t) => (
            <div className="eventCard" key={t.id}>
              <button className="card" onClick={() => open(t.id)}>
                <div className="row">
                  <ModeIcon mode={t.mode} />
                  <small className="end pill">
                    {t.finished ? "Beendet" : t.seed ? "Läuft" : "Vorbereitung"}
                  </small>
                </div>
                <h3>{t.name}</h3>
                <p>{modes[t.mode].name}</p>
                <div className="row meta">
                  <Users />
                  {t.players.length}
                  <CalendarDays />
                  {new Date(t.created).toLocaleDateString("de-DE")}
                  <ChevronRight className="end" />
                </div>
              </button>
              <button
                className="icon deleteEvent"
                aria-label={t.name + " löschen"}
                title="Turnier löschen"
                onClick={() => select(t)}
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </div>
      )}
      <h2 className="section">Mit einem Modus starten</h2>
      <div className="cards">
        {Object.entries(modes).map(([id, m]) => (
          <button key={id} className="card" onClick={() => create(id)}>
            <div className="row">
              <ModeIcon mode={id} />
              <ArrowUpRight className="end" />
            </div>
            <h3>{m.name}</h3>
            <p>{m.text}</p>
          </button>
        ))}
      </div>
    </main>
  );
}
function PlayerForm({
  player = {},
  save,
  remove,
  players,
  offerSave,
  createLabel,
  busy,
}) {
  const [err, set] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.target);
        const name = data.get("name").trim(),
          alias = data.get("alias").trim();
        if (!name || !alias) return set("Bitte beide Namen ausfüllen.");
        if (
          players.some(
            (p) =>
              p.id !== player.id &&
              p.alias.toLowerCase() === alias.toLowerCase(),
          )
        )
          return set("Dieser Künstlername ist schon vergeben.");
        save({ id: player.id || uid(), name, alias }, data.has("persist"));
      }}
    >
      <label>
        Name
        <input
          name="name"
          maxLength="45"
          required
          defaultValue={player.name}
          placeholder="Max Müller"
        />
      </label>
      <label>
        Dart-Künstlername
        <input
          name="alias"
          maxLength="35"
          required
          defaultValue={player.alias}
          placeholder="The Rocket"
        />
      </label>
      {offerSave && (
        <label className="row pick">
          <input type="checkbox" name="persist" defaultChecked />
          Im Spielerverzeichnis speichern
        </label>
      )}
      {err && <p role="alert">{err}</p>}
      <button disabled={busy} className="primary full">
        {player.id ? "Speichern" : (createLabel ?? "Hinzufügen")}
      </button>
      {remove && (
        <button type="button" className="danger full" onClick={remove}>
          <Trash2 />
          Spieler entfernen
        </button>
      )}
    </form>
  );
}
function Name({ p }) {
  return (
    <span className="identity">
      <b>{p.alias}</b>
      <small>{p.name}</small>
    </span>
  );
}
function Table({ t, league, edit }) {
  const rows = standings(t, !league);
  const safe = league ? cutoff(t, rows).safe.length : 0;
  const live = liveBoards(t);
  return (
    <div className="panel scroll">
      <table>
        <thead>
          <tr>
            {league && <th>#</th>}
            <th>Spieler</th>
            {league && <th>Punkte</th>}
            <th>Spiele</th>
            <th>Siege</th>
            <th>Remis</th>
            <th>Niederlagen</th>
            <th>Legs</th>
            <th>Diff.</th>
            {league ? (
              <>
                <th title="Buchholz">BH</th>
              </>
            ) : (
              <>
                <th>Siegquote</th>
                <th />
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((p, i) => (
            <tr
              key={p.id}
              className={
                league && t.mode === "mix" && i < safe ? "qualified" : ""
              }
            >
              {league && <td>{i + 1}</td>}
              <td>
                <div className="row">
                  <Name p={p} />
                  {live[p.id] && <Badge board={live[p.id]} compact />}
                </div>
              </td>
              {league && (
                <td>
                  <b>{p.points}</b>
                </td>
              )}
              <td>{p.won + p.drawn + p.lost}</td>
              <td>{p.won}</td>
              <td>{p.drawn}</td>
              <td>{p.lost}</td>
              <td>
                {p.legs}:{p.against}
              </td>
              <td>{p.diff}</td>
              {league ? (
                <>
                  <td>{p.buchholz}</td>
                </>
              ) : (
                <>
                  <td>
                    {p.won + p.lost + p.drawn
                      ? Math.round((p.won / (p.won + p.lost + p.drawn)) * 100) +
                        " %"
                      : "–"}
                  </td>
                  <td>
                    <button
                      className="icon"
                      aria-label={"Bearbeiten: " + p.alias}
                      onClick={() => edit(t.players.find((x) => x.id === p.id))}
                    >
                      <Pencil />
                    </button>
                  </td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Match({ t, g, byId, onClick }) {
  const w = winner(g);
  return (
    <button
      className="match"
      disabled={!onClick || !g.b || (!g.score && !g.board)}
      onClick={onClick}
    >
      {g.extra && (
        <div className="extraNote">
          Zusatzspiel · Wertung nur für {byId[g.a].alias}
        </div>
      )}
      {[g.a, g.b].map((id, i) => (
        <div className={"row " + (w && id === w ? "win" : "")} key={i}>
          {id ? <Name p={byId[id]} /> : <small>Freilos</small>}
          <b className="end">
            {g.score?.[i] ?? "–"}
            {g.breakdown?.length > 1 && <small> Sätze</small>}
          </b>
        </div>
      ))}
      {!!onClick && g.b && (
        <footer>
          {g.score ? (
            "Ergebnis ändern"
          ) : !g.board ? (
            "Warteliste"
          ) : g.ready ? (
            <>
              Board {g.board} · Spiel starten <Countdown g={g} t={t} />
            </>
          ) : (
            <>
              <Badge board={g.board} />
              <span>Ergebnis eintragen</span>
            </>
          )}
        </footer>
      )}
    </button>
  );
}
function Tree({ t, byId, score }) {
  return (
    <>
      <div className="overviewGraph">
        <Graph t={t} byId={byId} />
      </div>
      {!t.finished && (
        <>
          <h2 className="section">Aktuelle Runde</h2>
          <div className="cards">
            {t.tree.at(-1).map((g, j) => (
              <Match key={j} t={t} g={g} byId={byId} onClick={() => score(j)} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
function Tournament({
  t: raw,
  update,
  back,
  remote,
  external,
  serverLink,
  load,
}) {
  const t = schedule(raw);
  const [arena, setArena] = useState(false);
  const startGame = (index) => commit({ kind: "begin", index });
  const [view, setView] = useState(
    t.tree.length ? "Baum" : t.seed ? "Runden" : "Übersicht",
  );
  const [modal, show] = useState(null);
  const localLink = useConnection(t, update, modal);
  const phone = serverLink || localLink;
  const pair = () => show({ kind: "phone" });
  const [past, setPast] = useState(null);
  const close = () => show(null);
  async function commit(action, page) {
    if (remote) {
      close();
      if (!(await remote(action))) return;
    } else {
      const changed = applyControl(t, action);
      if (changed === t) {
        alert("Änderung nicht möglich. Bitte prüfe die Eingaben.");
        return;
      }
      if (update(changed, action) === false) return;
      close();
    }
    if (page) setView(page);
    setPast(null);
  }
  const tree = !!t.tree.length,
    active = !!t.seed,
    league = t.league.length;
  const current = (tree ? t.tree : t.league).at(-1);
  const done = complete(current);
  const byId = Object.fromEntries(t.players.map((p) => [p.id, p]));
  const rank = standings(t);
  const canStart =
    t.players.length >= 2 && (t.mode !== "mix" || t.players.length >= t.cut);
  const canAdvance = !t.limit || league < t.limit;
  const tabs = [
    "Übersicht",
    ...(league ? ["Runden", "Tabelle"] : []),
    ...(tree ? ["Baum"] : []),
  ];
  const selected = past ?? league - 1;
  useEffect(() => {
    if (!tabs.includes(view) || (view === "Übersicht" && active))
      setView(tree ? "Baum" : active ? "Runden" : "Übersicht");
    setPast(null);
  }, [active, tree]);
  useEffect(() => {
    if (!remote || !modal) return;
    if (
      modal.kind === "score" &&
      modal.signature === matchSignature(modal.index)
    )
      return;
    close();
  }, [raw]);

  function matchSignature(index) {
    return JSON.stringify([
      tree,
      t.tree.length,
      league,
      current?.[index],
      formatFor(t),
    ]);
  }
  const score = (index) =>
    current[index].ready
      ? startGame(index)
      : show({ kind: "score", index, signature: matchSignature(index) });
  const edit = (p) => show({ kind: "player", p });
  const champ = t.finished && (tree ? byId[winner(current[0])] : rank[0]);
  const controls = !active ? (
    <>
      <button
        className="light"
        disabled={!canStart}
        onClick={() => show({ kind: "pairs" })}
      >
        Paarungen festlegen
      </button>
      <button
        className="lime"
        disabled={!canStart}
        onClick={() =>
          commit({ kind: "start" }, t.mode === "ko" ? "Baum" : "Runden")
        }
      >
        <Play />
        Turnier starten
      </button>
    </>
  ) : !champ && done ? (
    <>
      {(tree || canAdvance) && (
        <button
          className="lime"
          onClick={() => commit({ kind: "next" }, tree ? "Baum" : "Runden")}
        >
          Nächste Runde
          <ArrowRight />
        </button>
      )}
      {!tree && (
        <button
          className={canAdvance ? "light" : "lime"}
          onClick={() => show({ kind: "finish" })}
        >
          <Trophy />
          {t.mode === "mix" ? "K.-o.-Runde" : "Liga beenden"}
        </button>
      )}
    </>
  ) : null;
  return (
    <>
      {arena ? (
        <Arena
          t={t}
          byId={byId}
          score={score}
          startGame={startGame}
          actions={controls}
          champ={champ}
          phone={phone}
          pair={remote && !serverLink ? null : pair}
          settings={() => show({ kind: "settings" })}
          exit={() => {
            setArena(false);
            if (document.fullscreenElement)
              document.exitFullscreen().catch(() => {});
          }}
        />
      ) : (
        <main>
          {back && (
            <button className="back" onClick={back}>
              <ArrowLeft />
              Alle Turniere
            </button>
          )}
          <div className="row title">
            <h1>{t.name}</h1>
            <button
              className="primary end"
              onClick={() => {
                setArena(true);
                document.documentElement.requestFullscreen?.().catch(() => {});
              }}
            >
              <Monitor />
              Turnieransicht
            </button>
            <button
              className="soft"
              onClick={() =>
                serverLink ? serverLink.project() : openDisplay(t, external)
              }
            >
              <Projector />
              Beamer öffnen
            </button>
            {(!remote || serverLink) && (
              <button
                className="soft"
                onClick={() => show({ kind: "phone", device: true })}
              >
                <Laptop />
                {serverLink ? "Turnier freigeben" : "Laptop verbinden"}
              </button>
            )}
            {(!remote || serverLink) && (
              <button className="soft" onClick={pair}>
                <Smartphone />
                {phone.error
                  ? "Verbindung prüfen"
                  : phone.session
                    ? "Handy aktiv"
                    : "Handy verbinden"}
              </button>
            )}
            <button className="soft" onClick={() => show({ kind: "settings" })}>
              <Settings />
              Einstellungen
            </button>
          </div>
          <div className="meta row wrap">
            <span>{modes[t.mode].name}</span>
            <span>{t.players.length} Spieler</span>
            <span>{t.boards ?? 2} Boards</span>
            {active && <span>{describe(formatFor(t))}</span>}
            {t.mode !== "ko" && (
              <span>{t.limit ? t.limit + " Ligarunden" : "Open End"}</span>
            )}
            {t.mode === "mix" && <span>Top {t.cut} ins K. o.</span>}
          </div>
          <div className="banner row wrap">
            <div>
              <small>
                {champ
                  ? "Turniersieg"
                  : !active
                    ? "Vorbereitung"
                    : tree
                      ? "K.-o.-Phase"
                      : "Liga · Runde " + league}
              </small>
              <h3>
                {champ
                  ? "🏆 " + champ.alias
                  : !active
                    ? canStart
                      ? "Bereit zur Auslosung"
                      : "Spieler hinzufügen"
                    : done
                      ? "Runde abgeschlossen"
                      : current.filter((g) => !played(g)).length +
                        " offene Spiele"}
              </h3>
              {!active && (
                <small>
                  {canStart
                    ? "Beim Start wird die Teilnehmerliste fixiert."
                    : "Mindestens " +
                      (t.mode === "mix" ? t.cut : 2) +
                      " Spieler erforderlich."}
                </small>
              )}
            </div>
            <div className="row wrap end">
              {controls ??
                (!champ && view !== (tree ? "Baum" : "Runden") ? (
                  <button
                    className="lime"
                    onClick={() => {
                      setPast(null);
                      setView(tree ? "Baum" : "Runden");
                    }}
                  >
                    Zu den Spielen
                    <ArrowRight />
                  </button>
                ) : null)}
            </div>
          </div>
          <nav>
            {tabs.map((x) => (
              <button
                key={x}
                className={view === x ? "active" : ""}
                onClick={() => {
                  setView(x);
                  setPast(null);
                }}
              >
                {x === "Baum" ? "Turnierbaum" : x}
              </button>
            ))}
          </nav>
          {view === "Übersicht" && (
            <>
              <div className="row section wrap">
                <h2>Spieler ({t.players.length})</h2>
                {!active && load && (
                  <button
                    className="light end"
                    disabled={t.players.length >= 128}
                    onClick={() => show({ kind: "roster" })}
                  >
                    <Users />
                    Aus Verzeichnis
                  </button>
                )}
                {!active && (
                  <button
                    disabled={t.players.length >= 128}
                    className={load ? "primary" : "primary end"}
                    onClick={() => edit()}
                  >
                    <UserPlus />
                    Spieler hinzufügen
                  </button>
                )}
              </div>
              {t.players.length ? (
                <Table t={t} edit={edit} />
              ) : (
                <div className="panel blank">
                  <Users size={36} />
                  <h3>Noch keine Spieler</h3>
                  <p>
                    Füge die Teilnehmer mit Namen und Dart-Künstlernamen hinzu.
                  </p>
                </div>
              )}
            </>
          )}
          {view === "Tabelle" && (
            <>
              <h2 className="section">Ligatabelle</h2>
              <Table t={t} league />
              <p className="hint">
                {t.mode === "mix"
                  ? "Grün markiert sind die nach aktuellem Stand qualifizierten Spieler. "
                  : ""}
                {orderText(t)}
              </p>
            </>
          )}
          {view === "Runden" && (
            <>
              <div className="row section">
                <h2>Spiele</h2>
                <select
                  className="end"
                  aria-label="Runde"
                  value={selected}
                  onChange={(e) => setPast(Number(e.target.value))}
                >
                  {t.league.map((_, i) => (
                    <option value={i} key={i}>
                      Runde {i + 1}
                    </option>
                  ))}
                </select>
              </div>
              <div className="cards">
                {t.league[selected].map((g, i) => (
                  <Match
                    t={t}
                    key={i}
                    g={g}
                    byId={byId}
                    onClick={
                      !tree && !champ && selected === league - 1
                        ? () => score(i)
                        : null
                    }
                  />
                ))}
              </div>
            </>
          )}
          {view === "Baum" && <Tree t={t} byId={byId} score={score} />}
        </main>
      )}
      {modal?.kind === "pairs" && (
        <Modal title="Erste Runde" close={close}>
          <Pairings
            t={t}
            save={(manual) =>
              commit(
                { kind: "start", manual },
                t.mode === "ko" ? "Baum" : "Runden",
              )
            }
          />
        </Modal>
      )}
      {modal?.kind === "phone" && (
        <Modal
          title={
            modal.device
              ? serverLink
                ? "Turnier freigeben"
                : "Laptop verbinden"
              : "Handy verbinden"
          }
          close={close}
        >
          <Connect link={phone} device={modal.device} />
        </Modal>
      )}
      {modal?.kind === "settings" && (
        <Modal title="Einstellungen" close={close}>
          <SettingsForm
            initial={t}
            save={(v) =>
              commit({
                kind: "settings",
                values: {
                  name: v.name,
                  boards: v.boards,
                  autoStart: v.autoStart,
                  mode: v.mode,
                  limit: v.limit,
                  cut: v.cut,
                  formats: v.formats,
                  layout: v.layout,
                  priority: v.priority,
                  hideKoGames: v.hideKoGames,
                },
              })
            }
          />
        </Modal>
      )}
      {modal?.kind === "roster" && (
        <Modal title="Aus Verzeichnis" close={close}>
          <Directory
            load={load}
            players={t.players}
            save={(players) => commit({ kind: "roster", players })}
          />
        </Modal>
      )}
      {modal?.kind === "player" && (
        <Modal
          title={modal.p ? "Spieler bearbeiten" : "Spieler hinzufügen"}
          close={close}
        >
          {modal.p && <small>Änderungen gelten nur für dieses Turnier.</small>}
          <PlayerForm
            offerSave={!!load && !modal.p}
            players={t.players}
            player={modal.p}
            save={(player, persist) =>
              commit({ kind: "player", player, persist })
            }
            remove={
              !active && modal.p
                ? () => commit({ kind: "remove", id: modal.p.id })
                : null
            }
          />
        </Modal>
      )}
      {modal?.kind === "score" && current?.[modal.index] && (
        <Modal title="Ergebnis eintragen" close={close}>
          <Score
            format={formatFor(t)}
            g={current[modal.index]}
            byId={byId}
            save={(s) => commit({ kind: "score", index: modal.index, rows: s })}
          />
        </Modal>
      )}
      {modal?.kind === "finish" && (
        <Modal
          title={
            t.mode === "mix" ? "K.-o.-Runde starten?" : "Liga abschließen?"
          }
          close={close}
        >
          <p>
            Damit endet die Liga nach Runde {league}. Die Tabelle wird
            festgeschrieben.
          </p>
          {t.mode === "mix" ? (
            <Qualifiers
              key={JSON.stringify([
                t.cut,
                t.priority,
                rank.map((p) => [p.id, p.points]),
              ])}
              t={t}
              rank={rank}
              save={(picks) => commit({ kind: "qualify", picks }, "Baum")}
            />
          ) : (
            <>
              <h3>Platz 1 · {rank[0].alias}</h3>
              <button
                className="primary full"
                onClick={() => commit({ kind: "finish" }, "Tabelle")}
              >
                Liga abschließen
              </button>
            </>
          )}
        </Modal>
      )}
    </>
  );
}

function App() {
  const [db, set] = useState(read);
  useAutoStart(db, set);
  const [saved, status] = useState(false);
  const [dialog, show] = useState(null);
  useEffect(() => {
    if (db)
      try {
        localStorage.setItem(key, JSON.stringify(db));
        status(true);
      } catch {
        status(false);
      }
  }, [db]);
  if (!db)
    return (
      <main>
        Der lokale Speicher konnte nicht gelesen werden. Bitte prüfe die
        Browsereinstellungen.
      </main>
    );
  const load = () => directory(db.list, db.profiles);
  const manage = (cmd) => {
    const profiles = editProfiles(db.profiles, cmd);
    set({ ...db, profiles });
    return directory(db.list, profiles);
  };
  const t = db.list.find((x) => x.id === db.active);
  const open = (id) => set({ ...db, active: id });
  const close = () => show(null);
  return (
    <>
      <header>
        <div className="container row">
          <button className="logo" onClick={() => open(null)}>
            <span>
              <Target />
            </span>
            Dartbase
          </button>
          <button className="home" onClick={() => open(null)}>
            <Trophy />
            Turniere
          </button>
          <small className={"row end " + (saved ? "saved" : "danger")}>
            <CheckCheck />
            {saved ? "Lokal gespeichert" : "Nicht gespeichert"}
          </small>
          <Theme />
          <button
            className="icon"
            aria-label="Hilfe"
            onClick={() => show("help")}
          >
            <HelpCircle />
          </button>
        </div>
      </header>
      {t ? (
        <Tournament
          t={t}
          key={t.id}
          load={load}
          update={(next, action) => {
            let profiles = db.profiles;
            if (action?.kind === "player" && action.persist) {
              try {
                profiles = editProfiles(profiles, {
                  kind: "create",
                  player: action.player,
                });
              } catch (e) {
                alert(e.message);
                return false;
              }
            }
            set({
              ...db,
              profiles,
              list: db.list.map((x) => (x.id === t.id ? next : x)),
            });
          }}
          back={() => open(null)}
        />
      ) : (
        <>
          <Home
            remove={(target) =>
              set((prev) => ({
                ...prev,
                list: prev.list.filter((t) => t.id !== target.id),
                exampleRemoved:
                  prev.exampleRemoved || target.id === "example-32-v1",
              }))
            }
            manage={manage}
            load={load}
            list={db.list}
            create={show}
            open={open}
          />
          <div className="container importBox">
            <button className="soft" onClick={() => exportLocal(db)}>
              Turniere exportieren
            </button>
          </div>
        </>
      )}
      {dialog === "help" ? (
        <Modal title="So funktioniert Dartbase" close={close}>
          <h3>Turniere & Spieler</h3>
          <p>
            Lege zuerst dein Turnier an. In der Übersicht kannst du bis zu 128
            Spieler hinzufügen. Nach der Auslosung bleibt das Feld fest. Das
            Spielerverzeichnis auf der Startseite erlaubt das Erstellen,
            Bearbeiten und Löschen von Profilen. Für Gäste entfernst du beim
            Hinzufügen den Haken „Im Spielerverzeichnis speichern“. Nutze „Aus
            Verzeichnis“, um beim nächsten Turnier dieselben Profile zu
            verwenden.
          </p>
          <h3>Liga</h3>
          <p>
            Für Runde eins kannst du die Paarungen selbst festlegen oder
            auslosen lassen. Danach werden die Paarungen gemeinsam optimiert.
            Ähnliche Punkte sind das Ziel. Wiederholungen, besonders direkte
            Rückspiele, kosten einen Aufschlag. Bei ähnlichen Paarungen zählen
            auch Leg-Differenz, Tabellenplatz und letzter Ausgang.
          </p>
          <p>
            Siege zählen drei Punkte, Remis einen, Niederlagen keinen. Bei
            ungerader Spielerzahl erhält ein Spieler ein Zusatzspiel gegen
            jemanden, dessen reguläres Spiel bereits beendet ist. Nur für den
            ersten zählt das Ergebnis. Bei Punktgleichheit entscheiden
            standardmäßig zuerst die Leg-Differenz, dann Buchholz, gewonnene
            Legs und die Losreihenfolge. Buchholz ist die Summe der Punkte der
            Gegner aus den Wertungsspielen. Für „Liga + Turnierbaum“ kannst du
            die Priorität in den Einstellungen ändern oder bei gleicher
            Punktzahl die letzten K.-o.-Plätze selbst vergeben.
          </p>
          <h3>K. o.</h3>
          <p>
            Nach einer vollständigen Ligarunde kannst du die besten X in den
            Baum übernehmen. Die Bestplatzierten erhalten nötige Freilose. Im
            direkten K. o. kannst du die erste Runde selbst einteilen oder
            auslosen lassen. Mit „Nächste Runde“ werden die Ergebnisse fixiert.
          </p>
          <h3>Turnieransicht</h3>
          <p>
            Beim Rundenstart sind die ersten Boards aktiv. Nach einem Ergebnis
            rückt das nächste Paar der Warteliste auf das freie Board. Bestätige
            den Aufruf mit „Spiel starten“. Die pulsierenden Punkte mit
            Boardnummer markieren laufende Spiele. Unter „Vorrundenanzeige“
            kannst du die Warteliste, die nächsten zwei Spiele mit bisherigen
            Ergebnissen oder die komplette Runde mit Markierungen wählen.
          </p>
          <h3>Beamer und zweiter Laptop</h3>
          <p>
            Unter Windows mit Win + P „Erweitern“ wählen. „Beamer öffnen“ zeigt
            ein eigenes Fenster. Ziehe es auf den Beamer und aktiviere dort
            Vollbild. Die Eingaben bleiben am Laptop.
          </p>
          <p>
            Über „Laptop verbinden“ kannst du das aktuelle Turnier im WLAN
            freigeben. Der Zuschauerlink zeigt den Spielstand. Der private
            Leitungslink erlaubt Änderungen. Der Hauptlaptop muss im Turnier
            bleiben.
          </p>
          <h3>Speicherung</h3>
          <p>
            Alle bestätigten Änderungen werden automatisch in diesem Browser
            gespeichert. Nutze nur einen Tab. Beim Löschen der Websitedaten
            gehen die Turniere verloren.
          </p>
        </Modal>
      ) : (
        dialog && (
          <Modal title="Neues Turnier" close={close}>
            <SettingsForm
              initial={{ ...empty, mode: dialog }}
              save={(v) => {
                const next = {
                  ...v,
                  id: uid(),
                  created: Date.now(),
                  players: [],
                  league: [],
                  tree: [],
                  finished: false,
                };
                set({ ...db, list: [next, ...db.list], active: next.id });
                close();
              }}
            />
          </Modal>
        )
      )}
    </>
  );
}
const localScreen = location.hash.startsWith("#beamer=");
const linked = ["/laptop", "/beamer"].includes(location.pathname);
createRoot(document.getElementById("root")).render(
  document.documentElement.hasAttribute("data-server") ? (
    <ServerApp
      Home={Home}
      Tournament={Tournament}
      Modal={Modal}
      SettingsForm={SettingsForm}
      initial={empty}
    />
  ) : linked ? (
    <Remote Tournament={Tournament} />
  ) : localScreen ? (
    <LocalDisplay storageKey={key} />
  ) : (
    <App />
  ),
);
