import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Score } from "./Scoring";
import "./phone.css";

const key = location.hash.slice(1);
async function request(path, data) {
  const res = await fetch(path, {
    method: data ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(data ? 15000 : 5000),
  });
  const json = await res.json();
  if (!res.ok) throw Error(json);
  return json;
}
function Phone() {
  const [state, set] = useState(null);
  const [selected, select] = useState(null);
  const [online, connect] = useState(false);
  const [message, notify] = useState("");
  const [sending, busy] = useState(false);
  const [revision, refresh] = useState(0);
  useEffect(() => {
    let closed = false,
      timer;
    async function poll() {
      try {
        const current = await request("/boards");
        if (closed) return;
        set(current);
        connect(true);
        if (
          selected &&
          !sending &&
          !current.games.some((g) => g.id === selected.id)
        ) {
          select(null);
          notify("Das Spiel ist nicht mehr offen. Bitte Boards prüfen.");
        }
      } catch {
        if (!closed) connect(false);
      }
      if (!closed) timer = setTimeout(poll, 1600);
    }
    poll();
    return () => {
      closed = true;
      clearTimeout(timer);
    };
  }, [selected, sending, revision]);
  async function send(rows) {
    if (sending || !online) return;
    busy(true);
    notify("");
    try {
      await request("/result", { rows, id: selected.id });
      notify("✓ Board " + selected.board + " · Ergebnis gespeichert");
      select(null);
      set((prev) => ({
        ...prev,
        games: prev.games.filter((g) => g.id !== selected.id),
      }));
    } catch (e) {
      notify(
        e instanceof TypeError || e.name === "TimeoutError"
          ? "Keine Bestätigung. Bitte am Laptop prüfen."
          : e.message,
      );
    } finally {
      busy(false);
      refresh((v) => v + 1);
    }
  }
  return (
    <main>
      <header>
        <b>Dartbase</b>
        <span className={online ? "ok" : ""}>
          {online ? "Verbunden" : "Verbinde …"}
        </span>
      </header>
      {!online && (
        <p role="alert">Laptop nicht erreichbar. WLAN und QR-Code prüfen.</p>
      )}
      {state && (
        <>
          <small>{state.phase}</small>
          <h1>{state.name}</h1>
          {message && <p role="status">{message}</p>}
          {selected ? (
            <article>
              <button
                disabled={sending}
                className="back"
                onClick={() => {
                  select(null);
                  notify("");
                }}
              >
                ← Alle Boards
              </button>
              <h2>Board {selected.board}</h2>
              <fieldset disabled={sending || !online}>
                <Score
                  key={selected.id}
                  g={{ a: "a", b: "b", extra: selected.extra }}
                  byId={{ a: { alias: selected.a }, b: { alias: selected.b } }}
                  format={state.format}
                  save={send}
                />
              </fieldset>
              {sending && <p>Warte auf Bestätigung …</p>}
            </article>
          ) : (
            <>
              {state.games.map((g) => (
                <button
                  key={g.id}
                  className="board"
                  disabled={!online || g.ready}
                  onClick={() => {
                    select(g);
                    notify("");
                  }}
                >
                  <div>
                    Board {g.board}
                    <span>
                      {g.ready ? "Wartet auf Start" : "Ergebnis eingeben →"}
                    </span>
                  </div>
                  {g.extra && <p>Zusatzspiel · Wertung nur für {g.a}</p>}
                  <strong>{g.a}</strong> <small>gegen</small>{" "}
                  <strong>{g.b}</strong>
                </button>
              ))}
              {!state.games.length && (
                <p>
                  Keine aktiven Spiele. Die Ansicht aktualisiert sich
                  automatisch.
                </p>
              )}
            </>
          )}
        </>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")).render(<Phone />);
