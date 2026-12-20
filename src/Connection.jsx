import { applyControl } from "./control";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { snapshot } from "./snapshot.js";
import { record } from "./tournament";

async function host(data) {
  const res = await fetch("/__handy", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Dartbase": "host" },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(6000),
  });
  const json = await res.json();
  if (!res.ok) throw Object.assign(Error(json), { status: res.status });
  return json;
}
export function useConnection(t, update, modal) {
  const [session, set] = useState(null);
  const [error, warn] = useState("");
  const current = useRef();
  const revision = useRef(0);
  const previous = useRef("");

  useLayoutEffect(() => {
    const encoded = JSON.stringify(t);
    if (previous.current !== encoded) {
      revision.current++;
      previous.current = encoded;
    }
    current.current = { t, update, modal, version: revision.current };
  });
  useEffect(() => {
    if (!session) return;
    let closed = false,
      timer,
      replies = [],
      sent = 0;
    async function sync() {
      try {
        const { version } = current.current;
        const pending = await host({
          action: "sync",
          owner: session.owner,
          state: snapshot(current.current.t),
          revision: version,
          tournament: sent === version ? undefined : current.current.t,
          replies,
        });
        if (closed) return;
        sent = version;
        const { t, update, modal } = current.current;
        let next = t;
        replies = pending.map(
          ({ request, id, rows, action, revision: expected }) => {
            if (action) {
              if (
                expected !== current.current.version ||
                next !== t ||
                (modal && modal.kind !== "phone")
              )
                return {
                  request,
                  error:
                    "Turnierleitung beschäftigt oder Stand geändert. Bitte erneut versuchen.",
                };
              try {
                const result = applyControl(t, action);
                if (result !== t) {
                  next = result;
                  return { request };
                }
              } catch {}
              return {
                request,
                error: "Diese Änderung ist nicht mehr möglich.",
              };
            }
            const g = snapshot(next).games.find((g) => g.id === id);
            if (!g || g.ready)
              return {
                request,
                error: "Spiel nicht mehr aktiv. Bitte Boards prüfen.",
              };
            if (modal?.kind === "score" && modal.index === g.index)
              return {
                request,
                error: "Dieses Ergebnis wird am Laptop bearbeitet.",
              };
            const changed = record(next, g.index, rows);
            if (changed === next)
              return {
                request,
                error: "Ergebnis passt nicht zu den Spielregeln.",
              };
            next = changed;
            return { request };
          },
        );
        if (next !== t) update(next);
        warn("");
      } catch (e) {
        if (closed) return;
        if (e.status === 410) set(null);
        warn("Handyverbindung unterbrochen. Freigabe prüfen.");
      }
      if (!closed) timer = setTimeout(sync, replies.length ? 100 : 900);
    }
    sync();
    return () => {
      closed = true;
      clearTimeout(timer);
      host({ action: "stop", owner: session.owner }).catch(() => {});
    };
  }, [session]);
  return { session, error, set, warn };
}

export function Connect({ link, device = false }) {
  const [copied, confirmCopy] = useState(null);
  const [role, selectRole] = useState(device ? "view" : "url");
  const url = link.session?.[role];
  const labels = { url: "Handy", view: "Zuschauer", laptop: "Turnierleitung" };

  const [ips, addresses] = useState([]);
  const [ip, choose] = useState("");
  const [busy, wait] = useState(false);
  const { session, error, set, warn } = link;
  useEffect(() => {
    if (session || link.central) return;
    host({ action: "addresses" })
      .then((list) => {
        addresses(list);
        choose(list[0]);
      })
      .catch(() =>
        warn("Bitte Dartbase mit npm run dev auf dem Laptop starten."),
      );
  }, [session]);
  async function connect() {
    wait(true);
    try {
      set(await host({ action: "start", ip }));
      warn("");
    } catch {
      warn(
        "Freigabe fehlgeschlagen. Prüfe das WLAN und die ausgewählte Adresse.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <div className="pair">
      {session ? (
        <>
          <div className="shareRoles">
            {Object.entries(labels).map(([k, label]) => (
              <button
                className={role === k ? "primary" : "soft"}
                key={k}
                onClick={() => selectRole(k)}
              >
                {label}
              </button>
            ))}
          </div>
          <p>
            {role === "view"
              ? "Nur die Live-Anzeige ohne Bedienelemente und bürgerliche Namen. Öffne diesen Link auf dem zweiten Laptop."
              : role === "laptop"
                ? "Privater Leitungslink. Wer ihn hat, kann das geöffnete Turnier bearbeiten und Teilnehmerdaten sehen. Nur an die Turnierleitung weitergeben."
                : "Im selben WLAN mit der Handykamera scannen. Der Link erlaubt die Ergebniseingabe für alle aktiven Boards."}
          </p>
          <QRCodeSVG value={url} size={210} marginSize={2} />
          <div className="row">
            <input
              aria-label={labels[role] + "-Link"}
              value={url}
              readOnly
              onFocus={(e) => e.target.select()}
            />
            <button
              className="soft"
              onClick={async (e) => {
                const input = e.currentTarget.previousElementSibling;
                input.select();
                try {
                  await navigator.clipboard.writeText(url);
                  confirmCopy(url);
                } catch {
                  confirmCopy("manual");
                }
              }}
            >
              {copied === url
                ? "Kopiert"
                : copied === "manual"
                  ? "Strg + C"
                  : "Kopieren"}
            </button>
          </div>
          <p>
            {link.central
              ? "Die Links gelten bis zum Ende der Freigabe oder einem Serverneustart."
              : "Lass das Turnier am Hauptlaptop geöffnet. Die Freigabe endet für alle Geräte gemeinsam."}
          </p>
          <button
            className="soft full"
            onClick={() => {
              set(null);
              warn("");
            }}
          >
            Freigabe beenden
          </button>
        </>
      ) : link.central ? (
        <>
          <p>
            Erstelle Links für das aktuelle Turnier. Die Geräte müssen im selben
            vertrauenswürdigen WLAN sein. Die Übertragung erfolgt über HTTP.
          </p>
          <button className="primary full" onClick={link.start}>
            Freigabe starten
          </button>
        </>
      ) : (
        <>
          <p>
            Verbinde die Geräte im selben vertrauenswürdigen WLAN. Die
            Übertragung erfolgt lokal über HTTP. Wähle die WLAN-Adresse dieses
            Laptops. Danach kannst du getrennte Links für Zuschauer,
            Turnierleitung und Handys abrufen.
          </p>
          <label>
            Netzwerkadresse des Laptops
            <select value={ip} onChange={(e) => choose(e.target.value)}>
              {ips.map((x) => (
                <option key={x} value={x}>
                  {x === "127.0.0.1" ? "Nur auf diesem Laptop (Test)" : x}
                </option>
              ))}
            </select>
          </label>
          <button
            className="primary full"
            disabled={!ip || busy}
            onClick={connect}
          >
            {busy
              ? "Verbinde …"
              : device
                ? "WLAN-Freigabe starten"
                : "QR-Code anzeigen"}
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
