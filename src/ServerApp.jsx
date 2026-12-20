import { Theme } from "./Options";
import React, { useEffect, useRef, useState } from "react";
import { Server, LogOut, Upload } from "lucide-react";
const storage = "dartbase-server";
async function request(path, key, id, data) {
  const response = await fetch(path, {
    method: data ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + (key || ""),
      "X-Event": id || "",
      "Content-Type": "application/json",
    },
    body: data ? JSON.stringify(data) : undefined,
    signal: AbortSignal.timeout(7000),
  });
  const json = await response.json();
  if (!response.ok)
    throw Object.assign(Error(json), { status: response.status });
  return json;
}
export function exportLocal(db) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify({ list: db.list, profiles: db.profiles })], {
      type: "application/json",
    }),
  );
  a.download = "Dartbase-Turniere.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export default function ServerApp({
  Home,
  Tournament,
  Modal,
  SettingsForm,
  initial,
}) {
  const [key, authorize] = useState(() => sessionStorage.getItem(storage));
  const [info, setInfo] = useState(null);
  const [id, open] = useState(null);
  const [event, display] = useState(null);
  const [list, setList] = useState([]);
  const [dialog, show] = useState(null);
  const [notice, notify] = useState("");
  const [offline, disconnect] = useState(false);
  const [waiting, busy] = useState(false);
  const pending = useRef(false);
  function logout() {
    sessionStorage.removeItem(storage);
    authorize(null);
    open(null);
    display(null);
    setList([]);
    show(null);
  }
  function problem(e) {
    if (e.status === 403) logout();
    notify(
      e.status
        ? e.message
        : "Server nicht erreichbar. Bitte Verbindung prüfen.",
    );
  }
  useEffect(() => {
    request("/info").then(setInfo).catch(problem);
  }, []);
  useEffect(() => {
    if (!key) return;
    let stop = false,
      timer;
    async function sync() {
      try {
        const result = await request(id ? "/state" : "/list", key, id);
        if (stop) return;
        if (!pending.current) {
          if (id)
            display((prev) =>
              prev?.t.id === id && prev.revision > result.revision
                ? prev
                : prev?.revision === result.revision && prev.t.id === id
                  ? { ...prev, session: result.session }
                  : result,
            );
          else setList(result);
        }
        disconnect(false);
      } catch (e) {
        if (!stop) {
          if (id && e.status === 404) {
            open(null);
            display(null);
            notify("Dieses Turnier wurde gelöscht.");
            return;
          }
          disconnect(true);
          if (e.status === 403) problem(e);
        }
      }
      if (!stop) timer = setTimeout(sync, id ? 950 : 3000);
    }
    sync();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [key, id]);
  async function send(path, data, callback) {
    if (pending.current) return false;
    pending.current = true;
    busy(true);
    notify("");
    try {
      const result = await request(path, key, id, data);
      await callback(result);
      return true;
    } catch (e) {
      problem(e);
      return false;
    } finally {
      pending.current = false;
      busy(false);
    }
  }
  async function submit(action) {
    return send("/result", { action, revision: event.revision }, async () =>
      display(await request("/state", key, id)),
    );
  }
  async function share(stop = false) {
    return send("/share", { stop }, (session) =>
      display((prev) => ({ ...prev, session })),
    );
  }
  async function project() {
    const popup = window.open(
      "about:blank",
      "dartbase-" + id,
      "popup=yes,width=1280,height=800",
    );
    if (!popup) return notify("Für die Beameransicht bitte Pop-ups erlauben.");
    if (event.session) {
      popup.location.replace(event.session.view);
      return;
    }
    const ok = await send("/share", { stop: false }, (session) => {
      display((prev) => ({ ...prev, session }));
      popup.location.replace(session.view);
    });
    if (!ok) popup.close();
  }
  const link = {
    project,
    central: true,
    session: event?.session,
    set: () => share(true),
    start: () => share(),
    error: "",
    warn: () => {},
  };
  const localControls = info?.code && (
    <details>
      <summary>Serverzugang anzeigen</summary>
      <p>{info.base}</p>
      <code>{info.code}</code>
      <button
        className="soft full"
        onClick={async () => {
          if (
            !confirm("Server beenden? Alle verbundenen Geräte werden getrennt.")
          )
            return;
          try {
            const auth = await request("/login", null, null, {
              code: info.code,
            });
            await request("/stop", auth.key, null, {});
            logout();
            setInfo(null);
            notify("Server beendet. Zum Starten Dartbase-Server.cmd öffnen.");
          } catch (e) {
            problem(e);
          }
        }}
      >
        Server beenden
      </button>
    </details>
  );
  if (!key)
    return (
      <main className="serverLogin">
        <div className="panel">
          <div className="row">
            <Server />
            <b>Dartbase · Turnierserver</b>
          </div>
          <h2>Mit dem Server verbinden</h2>
          {info?.code ? (
            <>
              <p>
                Auf dem zweiten Laptop diese Adresse öffnen und den Code aus dem
                Serverfenster eingeben.
              </p>
              <h3>{info.base}</h3>
              <button
                className="primary full"
                onClick={() =>
                  send("/login", { code: info.code }, ({ key }) => {
                    sessionStorage.setItem(storage, key);
                    authorize(key);
                  })
                }
              >
                Hier anmelden
              </button>
              {localControls}
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(
                  "/login",
                  { code: e.target.elements.code.value.trim().toUpperCase() },
                  ({ key }) => {
                    sessionStorage.setItem(storage, key);
                    authorize(key);
                  },
                );
              }}
            >
              <p>
                Den Zugangscode findest du im Serverfenster oder unter
                127.0.0.1:5181 auf dem ersten Laptop.
              </p>
              <label>
                Zugangscode
                <input name="code" autoComplete="off" required maxLength={24} />
              </label>
              <button className="primary full" disabled={waiting}>
                Anmelden
              </button>
            </form>
          )}
          {notice && <p role="alert">{notice}</p>}
        </div>
      </main>
    );
  const load = () => request("/players", key);
  const home = () => {
    open(null);
    display(null);
  };
  return (
    <>
      <header>
        <div className="container row">
          <button className="logo" onClick={home}>
            <span>
              <Server />
            </span>
            Dartbase
          </button>
          <button className="home" onClick={home}>
            Turniere
          </button>
          <small className="end">
            {offline
              ? "Verbindung unterbrochen"
              : waiting
                ? "Speichert …"
                : "Server verbunden"}
          </small>
          <Theme />
          <button onClick={logout} aria-label="Abmelden" title="Abmelden">
            <LogOut />
          </button>
        </div>
      </header>
      {!id ? (
        <>
          <Home
            remove={({ id, revision }) =>
              send("/delete", { id, revision }, () =>
                setList((prev) => prev.filter((t) => t.id !== id)),
              )
            }
            manage={(cmd) => request("/players", key, null, cmd)}
            load={load}
            list={list}
            create={show}
            open={open}
          />
          <div className="container importBox">
            <button className="soft" onClick={() => show("import")}>
              <Upload />
              Turniere importieren
            </button>
            <p>Die Turniere werden auf dem Server gespeichert.</p>
            {localControls}
          </div>
        </>
      ) : event?.t.id === id ? (
        <Tournament
          key={id}
          t={event.t}
          remote={submit}
          serverLink={link}
          load={load}
          back={home}
        />
      ) : (
        <main>Turnier wird geladen …</main>
      )}
      {dialog === "import" ? (
        <Modal title="Turniere übernehmen" close={() => show(null)}>
          <p>
            In der bisherigen lokalen App „Turniere exportieren“ wählen und die
            JSON-Datei hier laden. Die Turniere werden als Kopien hinzugefügt.
          </p>
          <label>
            Turnierdatei
            <input
              type="file"
              accept=".json"
              onChange={async (e) => {
                const file = e.target.files[0];
                if (!file) return;
                try {
                  const data = JSON.parse(await file.text());
                  show(null);
                  await send("/import", data, async (n) => {
                    setList(await request("/list", key));
                    notify(n + " Turniere übernommen.");
                  });
                } catch {
                  show(null);
                  notify("Datei konnte nicht gelesen werden.");
                }
              }}
            />
          </label>
        </Modal>
      ) : (
        dialog && (
          <Modal title="Neues Turnier" close={() => show(null)}>
            <SettingsForm
              initial={{ ...initial, mode: dialog }}
              save={(v) => {
                show(null);
                send("/create", v, open);
              }}
            />
          </Modal>
        )
      )}
      {(offline || notice) && (
        <div className="networkStatus" role="status">
          {notice || "Verbindung unterbrochen · Letzter Stand"}
          {notice && <button onClick={() => notify("")}>OK</button>}
        </div>
      )}
    </>
  );
}
