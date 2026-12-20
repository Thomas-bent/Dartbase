import React, { useState } from "react";
import { firstSlots } from "./tournament.js";
export default function Pairings({ t, save }) {
  const [slots, set] = useState(() => firstSlots(t));
  const [partner, choose] = useState(slots[0]);
  const odd = slots.length % 2 === 1;
  const helper = partner === slots.at(-1) ? slots[0] : partner;
  function change(i, v) {
    const copy = slots.slice();
    const j = copy.indexOf(v);
    if (i === j || v === copy[i]) return;
    [copy[i], copy[j]] = [copy[j], copy[i]];
    set(copy);
  }
  const players = t.players
    .slice()
    .sort((a, b) => a.alias.localeCompare(b.alias, "de"));
  const options = players.map((p) => (
    <option key={p.id} value={p.id}>
      {p.alias}
    </option>
  ));
  const dropdown = (i) => (
    <select
      value={slots[i] ?? ""}
      aria-label={"Platz " + (i + 1)}
      onChange={(e) => change(i, e.target.value || null)}
    >
      {slots.includes(null) && <option value="">Freilos</option>}
      {options}
    </select>
  );
  const valid = slots.every((id, i) => i % 2 === 0 || id || slots[i - 1]);
  return (
    <>
      <p>
        Wähle die Künstlernamen für jedes Spiel. Bereits eingeteilte Spieler
        tauschen automatisch die Plätze.
      </p>
      {Array.from({ length: Math.floor(slots.length / 2) }, (_, i) => (
        <div className="pairing" key={i}>
          <small>{i + 1}</small>
          {dropdown(2 * i)}
          <small>vs</small>
          {dropdown(2 * i + 1)}
        </div>
      ))}
      {odd && (
        <>
          <h3>Zusatzspiel</h3>
          <p>
            Nur der Spieler links erhält eine Wertung. Der Gegner rechts spielt
            zuerst seine reguläre Partie.
          </p>
          <div className="pairing">
            <small>+</small>
            {dropdown(slots.length - 1)}
            <small>vs</small>
            <select
              aria-label="Zweiter Einsatz"
              value={helper}
              onChange={(e) => choose(e.target.value)}
            >
              {players
                .filter((p) => p.id !== slots.at(-1))
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.alias}
                  </option>
                ))}
            </select>
          </div>
        </>
      )}
      {!valid && (
        <p role="alert">Zwei Freilose dürfen nicht gegeneinander spielen.</p>
      )}
      <button
        disabled={!valid}
        className="primary full"
        onClick={() => save({ slots, helper })}
      >
        Mit diesen Paarungen starten
      </button>
    </>
  );
}
