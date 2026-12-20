import React, { useEffect, useState } from "react";
import { Moon, Sun, Pencil, Trash2, UserPlus } from "lucide-react";
import { criteria, priorities, cutoff } from "./tournament.js";
export function Theme() {
  const [dark, set] = useState(() => {
    try {
      return localStorage.getItem("dartbase.theme") === "dark";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem("dartbase.theme", dark ? "dark" : "light");
    } catch {}
  }, [dark]);
  const label = dark ? "Hellen Modus aktivieren" : "Darkmode aktivieren";
  return (
    <button
      className="icon"
      title={label}
      aria-label={label}
      onClick={() => set(!dark)}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}
export function orderText(t) {
  return t.mode === "mix" && t.priority === "manual"
    ? "Nur Punkte. Bei Gleichstand an der K.-o.-Grenze wählst du die Qualifizierten selbst. Die Setzreihenfolge innerhalb gleicher Punktzahlen folgt dem Los."
    : "Reihenfolge: " +
        ["Punkte", ...criteria(t).map((k) => priorities[k]), "Los"].join(
          " → ",
        ) +
        ".";
}
export function Priority({ t, change }) {
  return (
    <>
      <label>
        Bei Punktgleichheit
        <select
          disabled={!!t.tree?.length}
          value={t.priority ?? "diff"}
          onChange={(e) => change({ priority: e.target.value })}
        >
          {Object.entries(priorities).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <small>
        {orderText(t)}{" "}
        {t.priority === "direct" &&
          "Es zählen die Punkte aus regulären Spielen der punktgleichen Gruppe untereinander. Fehlt eine Begegnung, entscheidet das nächste Kriterium."}
      </small>
    </>
  );
}
export function Qualifiers({ t, rank, save }) {
  const { safe, tied, needed } = cutoff(t, rank);
  const [picks, set] = useState([]);
  return (
    <>
      {safe.length > 0 && (
        <>
          <h3>Qualifiziert</h3>
          <ol>
            {safe.map((p) => (
              <li key={p.id}>
                {p.alias} · {p.points} Pkt.
              </li>
            ))}
          </ol>
        </>
      )}
      {needed > 0 && (
        <>
          <h3>
            Plätze vergeben · {picks.length} von {needed}
          </h3>
          <p>
            Alle haben {tied[0].points} Punkte. Wähle {needed} für die
            K.-o.-Runde.
          </p>
          {tied.map((p) => (
            <label key={p.id} className="row pick">
              <input
                type="checkbox"
                checked={picks.includes(p.id)}
                disabled={!picks.includes(p.id) && picks.length >= needed}
                onChange={(e) =>
                  set(
                    e.target.checked
                      ? [...picks, p.id]
                      : picks.filter((id) => id !== p.id),
                  )
                }
              />
              {p.alias}
            </label>
          ))}
        </>
      )}
      <button
        className="primary full"
        disabled={picks.length !== needed}
        onClick={() => save(picks)}
      >
        Turnierbaum erstellen
      </button>
    </>
  );
}
export function Directory({ load, players = [], save, manage, PlayerForm }) {
  const [editor, edit] = useState(null),
    [error, warn] = useState(""),
    [busy, pending] = useState(false);
  const back = () => {
    edit(null);
    warn("");
  };
  async function submit(player) {
    if (busy) return;
    pending(true);
    warn("");
    try {
      const { id, name, alias } = player;
      set(await manage({ kind: editor.kind, player: { id, name, alias } }));
      if (editor.kind !== "delete") search("");
      back();
    } catch (e) {
      warn(
        e.status || !e.name || e.name === "Error"
          ? e.message
          : "Speichern fehlgeschlagen. Bitte Verbindung prüfen.",
      );
    } finally {
      pending(false);
    }
  }
  const [rows, set] = useState(null),
    [query, search] = useState(""),
    [selected, choose] = useState([]);
  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(load)
      .then((v) => {
        if (active) set(v);
      })
      .catch(() => {
        if (active) set(false);
      });
    return () => {
      active = false;
    };
  }, []);
  if (!rows)
    return (
      <p>
        {rows === false
          ? "Spieler konnten nicht geladen werden."
          : "Spieler werden geladen …"}
      </p>
    );
  if (editor)
    return (
      <>
        {editor.kind === "delete" ? (
          <>
            <h3>{editor.player.alias} löschen?</h3>
            <p>
              Das Profil wird aus dem Verzeichnis entfernt. Teilnehmer und
              Ergebnisse in bestehenden Turnieren bleiben erhalten.
            </p>
            <button
              disabled={busy}
              className="full danger"
              onClick={() => submit(editor.player)}
            >
              <Trash2 />
              Spieler löschen
            </button>
          </>
        ) : (
          <>
            <h3>{editor.player ? "Spieler bearbeiten" : "Neuer Spieler"}</h3>
            {editor.player && (
              <p>
                Die neuen Namen gelten im Verzeichnis und für künftige
                Anmeldungen. Die Statistik bleibt erhalten.
              </p>
            )}
            <PlayerForm
              players={rows}
              player={editor.player}
              save={submit}
              createLabel="Spieler erstellen"
              busy={busy}
            />
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button
          type="button"
          disabled={busy}
          className="full light"
          onClick={back}
        >
          Abbrechen
        </button>
      </>
    );
  const Entry = save ? "label" : "div";
  const visible = rows.filter((p) =>
    (p.alias + " " + p.name).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const taken = (p) =>
    players.some(
      (q) => q.id === p.id || q.alias.toLowerCase() === p.alias.toLowerCase(),
    );
  const chosen = rows.filter((p) => selected.includes(p.id));
  const blocked = (p) =>
    taken(p) ||
    (!selected.includes(p.id) &&
      (players.length + chosen.length >= 128 ||
        chosen.some((q) => q.alias.toLowerCase() === p.alias.toLowerCase())));
  return (
    <>
      {manage && (
        <button
          className="primary full"
          onClick={() => edit({ kind: "create" })}
        >
          <UserPlus />
          Spieler erstellen
        </button>
      )}
      <input
        type="search"
        aria-label="Spieler suchen"
        placeholder="Künstlername oder Name"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <p className="hint">Über alle Turniere · Siege / Remis / Niederlagen</p>
      <div className="directory">
        {!visible.length && (
          <p>
            {rows.length
              ? "Keine Treffer"
              : manage
                ? "Noch keine Spieler gespeichert."
                : "Noch keine Spieler gespeichert. Du kannst im Spielerverzeichnis auf der Startseite Profile anlegen."}
          </p>
        )}
        {visible.map((p) => (
          <Entry key={p.id} className="row pick">
            {save && (
              <input
                type="checkbox"
                aria-label={p.alias}
                checked={selected.includes(p.id)}
                disabled={blocked(p)}
                onChange={(e) =>
                  choose(
                    e.target.checked
                      ? [...selected, p.id]
                      : selected.filter((id) => id !== p.id),
                  )
                }
              />
            )}
            <span>
              <strong>{p.alias}</strong> · {p.name}
              <br />
              <small>
                {p.events} {p.events === 1 ? "Turnier" : "Turniere"} · {p.won} /{" "}
                {p.drawn} / {p.lost} · {p.legs}:{p.against} Legs
              </small>
              {taken(p) && <small> · Bereits vergeben</small>}
            </span>
            {manage && (
              <div className="row end profileActions">
                <button
                  className="icon"
                  title="Bearbeiten"
                  aria-label={p.alias + " bearbeiten"}
                  onClick={() => edit({ kind: "edit", player: p })}
                >
                  <Pencil />
                </button>
                <button
                  className="icon danger"
                  title="Löschen"
                  aria-label={p.alias + " löschen"}
                  onClick={() => edit({ kind: "delete", player: p })}
                >
                  <Trash2 />
                </button>
              </div>
            )}
          </Entry>
        ))}
      </div>
      {save && (
        <button
          className="primary full"
          disabled={!chosen.length || chosen.some(taken)}
          onClick={() =>
            save(chosen.map(({ id, name, alias }) => ({ id, name, alias })))
          }
        >
          Auswahl hinzufügen ({chosen.length})
        </button>
      )}
    </>
  );
}
