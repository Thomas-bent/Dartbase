import { Theme } from "./Options";
import React, { useEffect, useState, useRef } from "react";
import Arena from "./Arena";
import { standings, winner } from "./tournament";

export function openDisplay(t, external) {
  const url =
    external ||
    location.origin + location.pathname + "#beamer=" + encodeURIComponent(t.id);
  const win = window.open(
    url,
    "dartbase-" + t.id,
    "popup=yes,width=1280,height=800",
  );
  if (!win)
    alert(
      "Bitte erlaube für Dartbase Pop-ups, um das Beamerfenster zu öffnen.",
    );
}
function Display({ t }) {
  useEffect(() => {
    document.title = "Dartbase · Beamer";
    const scroll = setInterval(() => {
      for (const el of document.querySelectorAll(
        ".rankScroll,.audienceBoards,.audienceQueue",
      )) {
        if (el.scrollHeight <= el.clientHeight + 1 || !el.clientHeight)
          continue;
        const heading = el.querySelector("thead")?.offsetHeight || 0;
        const row = el.querySelector("tbody tr, article, .waiting");
        const step = row
          ? row.offsetHeight +
            parseFloat(getComputedStyle(row).marginBottom || 0)
          : el.clientHeight;
        const page =
          Math.max(1, Math.floor((el.clientHeight - heading) / step)) * step;
        const end = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
        el.scrollTo({ top: end ? 0 : el.scrollTop + page, behavior: "smooth" });
      }
    }, 8500);
    return () => clearInterval(scroll);
  }, []);
  if (!t) return <main>Warte auf das Turnier …</main>;
  const byId = Object.fromEntries(t.players.map((p) => [p.id, p]));
  const champ =
    t.finished &&
    (t.tree.length ? byId[winner(t.tree.at(-1)[0])] : standings(t)[0]);
  return <Arena t={t} byId={byId} champ={champ} audience />;
}
export function LocalDisplay({ storageKey }) {
  const id = decodeURIComponent(location.hash.slice("#beamer=".length));
  function read() {
    try {
      return JSON.parse(localStorage.getItem(storageKey))?.list.find(
        (t) => t.id === id,
      );
    } catch {
      return null;
    }
  }
  const [t, set] = useState(read);
  useEffect(() => {
    const refresh = () => set(read());
    window.addEventListener("storage", refresh);
    refresh();
    return () => window.removeEventListener("storage", refresh);
  }, []);
  return <Display t={t} />;
}
export function Remote({ Tournament }) {
  const viewer = location.pathname === "/beamer";
  const [data, set] = useState(null);
  const [message, warn] = useState("");
  const [offline, disconnected] = useState(false);
  const [busy, wait] = useState(false);
  const sending = useRef(false);
  const headers = {
    Authorization: "Bearer " + location.hash.slice(1),
    "Content-Type": "application/json",
  };
  useEffect(() => {
    let closed = false,
      timer;
    async function poll() {
      try {
        const response = await fetch("/state", {
          headers,
          signal: AbortSignal.timeout(4500),
        });
        if (!response.ok) {
          if (!closed && [403, 404].includes(response.status)) set(null);
          throw Error();
        }
        const state = await response.json();
        if (closed) return;
        if (!sending.current)
          set((prev) => (prev?.revision >= state.revision ? prev : state));
        disconnected(false);
      } catch {
        if (!closed) disconnected(true);
      }
      if (!closed) timer = setTimeout(poll, 700);
    }
    poll();
    return () => {
      closed = true;
      clearTimeout(timer);
    };
  }, []);
  async function submit(action) {
    if (sending.current || offline) return false;
    wait(true);
    sending.current = true;
    warn("");
    try {
      const res = await fetch("/result", {
        method: "POST",
        headers,
        body: JSON.stringify({ action, revision: data.revision }),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) {
        warn(await res.json());
        return false;
      }
      const fresh = await fetch("/state", {
        headers,
        signal: AbortSignal.timeout(5000),
      });
      if (!fresh.ok) throw Error();
      set(await fresh.json());
      return true;
    } catch {
      warn("Keine Bestätigung. Bitte den Spielstand am Hauptlaptop prüfen.");
      return false;
    } finally {
      sending.current = false;
      wait(false);
    }
  }
  if (!data)
    return (
      <main>
        {offline
          ? "Freigabe nicht erreichbar. Bitte den Link am Hauptlaptop prüfen."
          : "Verbindung wird hergestellt …"}
      </main>
    );
  return (
    <>
      {viewer ? (
        <Display t={data.t} />
      ) : (
        <>
          <header>
            <div className="container row">
              <strong>Dartbase</strong>
              <small>Turnierleitung · WLAN</small>
              <Theme />
            </div>
          </header>
          <Tournament t={data.t} remote={submit} external={data.view} />
        </>
      )}
      {(message || offline || busy) && (
        <div className="networkStatus" role="status">
          {offline
            ? "Verbindung unterbrochen · Letzter Stand"
            : busy
              ? "Wird gespeichert …"
              : message}
          {message && !offline && !busy && (
            <button onClick={() => warn("")}>OK</button>
          )}
        </div>
      )}
    </>
  );
}
