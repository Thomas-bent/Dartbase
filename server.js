import { initialProfiles, editProfiles, directory } from "./src/profiles.js";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { addresses, body, bundle } from "./phone-server.js";
import { applyControl } from "./src/control.js";
import {
  schedule,
  startDue,
  nextDeadline,
  standings,
} from "./src/tournament.js";
import { snapshot } from "./src/snapshot.js";
import { withExample } from "./src/example.js";

const token = () => randomBytes(24).toString("base64url");
function checkImport(t) {
  if (
    typeof t?.name !== "string" ||
    !["liga", "ko", "mix"].includes(t.mode) ||
    !Array.isArray(t.players) ||
    t.players.length > 128 ||
    !Array.isArray(t.tree) ||
    !Array.isArray(t.league)
  )
    throw Error();
  const ids = new Set(t.players.map((p) => p.id));
  if (
    ids.size !== t.players.length ||
    t.players.some(
      (p) =>
        typeof p.alias !== "string" ||
        typeof p.name !== "string" ||
        typeof p.id !== "string",
    )
  )
    throw Error();
  if (
    !Number.isInteger(t.boards ?? 2) ||
    (t.boards ?? 2) < 1 ||
    (t.boards ?? 2) > 64
  )
    throw Error();
  for (const round of [...t.tree, ...t.league]) {
    if (
      !Array.isArray(round) ||
      !round.length ||
      round.length > 64 ||
      round.some((g) => !ids.has(g.a) || (g.b && !ids.has(g.b)))
    )
      throw Error();
  }
  standings(t, true);
  snapshot(t);
  return schedule(t);
}

export async function serve({
  port = 5181,
  ip = addresses()[0],
  dir = resolve(".dartbase"),
} = {}) {
  if (!addresses().includes(ip)) throw Error("Keine lokale WLAN-Adresse");
  const assets = await bundle();
  assets.set("/handy", assets.get("/"));
  assets.set("/", [
    "text/html; charset=utf-8",
    assets.get("/laptop")[1].replace("<html ", '<html data-server="true" '),
  ]);
  const code = randomBytes(6).toString("hex").toUpperCase();
  const admin = token();
  const shares = new Map();
  const failures = new Map();
  mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(join(dir, "turniere.sqlite"));
  const firstRun = !db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='events'",
    )
    .get();
  db.exec(
    "CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY, rev INTEGER NOT NULL, data TEXT NOT NULL)",
  );
  const events = new Map(
    db
      .prepare("SELECT * FROM events ORDER BY rowid DESC")
      .all()
      .map((row) => [row.id, { revision: row.rev, t: JSON.parse(row.data) }]),
  );
  const write = db.prepare(
    "INSERT INTO events VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET rev=excluded.rev,data=excluded.data",
  );
  const firstDirectory = !db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='profiles'",
    )
    .get();
  db.exec(
    "CREATE TABLE IF NOT EXISTS profiles(id TEXT PRIMARY KEY, name TEXT NOT NULL, alias TEXT NOT NULL)",
  );
  const profile = db.prepare("INSERT OR REPLACE INTO profiles VALUES(?,?,?)");
  const saveProfile = ({ id, name, alias }) => profile.run(id, name, alias);
  const readProfiles = () => db.prepare("SELECT * FROM profiles").all();
  const tournaments = () => [...events.values()].map((e) => e.t);
  if (firstDirectory)
    for (const p of initialProfiles(tournaments())) saveProfile(p);
  function save(t, addition) {
    const revision = (events.get(t.id)?.revision ?? 0) + 1;
    if (addition) db.exec("BEGIN");
    try {
      write.run(t.id, revision, JSON.stringify(t));
      if (addition) {
        saveProfile(addition);
        db.exec("COMMIT");
      }
    } catch (e) {
      if (addition) db.exec("ROLLBACK");
      throw e;
    }
    events.set(t.id, { revision, t });
  }
  if (firstRun) save(withExample({ list: [] }).list[0]);
  function advance() {
    const now = Date.now();
    for (const { t } of events.values())
      if (nextDeadline(t) <= now) save(startDue(t, now));
  }
  advance();
  let base = "";
  const servers = [];
  async function handle(req, res) {
    const path = req.url;
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; frame-ancestors 'none'; base-uri 'none'",
    );
    const answer = (value, status = 200) => {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
      });
      res.end(JSON.stringify(value));
    };
    const forbidden = () => answer("Zugriff verweigert.", 403);
    try {
      const local =
        req.socket.localAddress === "127.0.0.1" &&
        req.socket.remoteAddress === "127.0.0.1";
      const origin =
        "http://" + req.socket.localAddress + ":" + req.socket.localPort;
      if (
        req.headers.host !== origin.slice(7) ||
        (req.headers.origin && req.headers.origin !== origin)
      )
        return forbidden();
      if (req.method === "GET" && assets.has(path)) {
        const [type, data] = assets.get(path);
        res.writeHead(200, { "Content-Type": type });
        return res.end(data);
      }
      if (req.method === "GET" && path === "/info")
        return answer(local ? { base, code } : { base });
      if (req.method === "POST" && path === "/login") {
        const client = req.socket.remoteAddress;
        const fail = failures.get(client);
        if (fail && fail.until > Date.now() && fail.count >= 10)
          return answer("Bitte eine Minute warten.", 429);
        const data = await body(req, 256);
        if (data.code !== code) {
          failures.set(client, {
            count: fail?.until > Date.now() ? fail.count + 1 : 1,
            until: Date.now() + 60000,
          });
          return answer("Zugangscode stimmt nicht.", 401);
        }
        failures.delete(client);
        return answer({ key: admin });
      }
      const auth = req.headers.authorization;
      const master = auth === "Bearer " + admin;
      const grant = [...shares.values()].find((s) =>
        [s.view, s.phone, s.control].some((key) => auth === "Bearer " + key),
      );
      if (!master && !grant) return forbidden();
      const get = req.method === "GET";
      const post = req.method === "POST";
      if (local && master && post && path === "/stop") {
        res.once("finish", () => setImmediate(close));
        return answer(true);
      }
      if (path === "/players") {
        if (!master) return forbidden();
        if (post) {
          const cmd = await body(req, 2048);
          let next;
          try {
            next = editProfiles(readProfiles(), cmd);
          } catch (e) {
            return answer(e.message, 409);
          }
          if (cmd.kind === "delete")
            db.prepare("DELETE FROM profiles WHERE id=?").run(cmd.player.id);
          else saveProfile(next.find((p) => p.id === cmd.player.id));
        }
        return answer(directory(tournaments(), readProfiles()));
      }
      if (master && get && path === "/list")
        return answer(
          [...events.values()]
            .map(({ t, revision }) => ({
              id: t.id,
              name: t.name,
              created: t.created,
              mode: t.mode,
              seed: !!t.seed,
              finished: t.finished,
              players: t.players.map(() => null),
              revision,
            }))
            .sort((a, b) => b.created - a.created),
        );
      if (master && post && path === "/create") {
        const values = await body(req);
        const t = {
          id: randomUUID(),
          players: [],
          tree: [],
          league: [],
          finished: false,
          created: Date.now(),
        };
        const next = applyControl(t, { kind: "settings", values });
        if (t === next) return answer("Einstellungen prüfen.", 400);
        save(next);
        return answer(next.id);
      }
      if (master && post && path === "/import") {
        const data = await body(req, 8000000);
        if (!Array.isArray(data.list)) throw Error();
        const items = data.list
          .filter(
            (t) =>
              !(
                t.id === "example-32-v1" &&
                !t.seed &&
                t.players?.length === 32 &&
                t.name === "Beispielturnier · Masters 32"
              ),
          )
          .map((t) => checkImport({ ...t, id: randomUUID() }));
        db.exec("BEGIN");
        try {
          for (const t of items) save(t);
          const existing = new Set(readProfiles().map((p) => p.id));
          for (const player of data.profiles ?? initialProfiles(items)) {
            if (existing.has(player.id)) continue;
            saveProfile(editProfiles([], { kind: "create", player })[0]);
            existing.add(player.id);
          }
          db.exec("COMMIT");
        } catch (e) {
          db.exec("ROLLBACK");
          for (const t of items) events.delete(t.id);
          throw e;
        }
        return answer(items.length);
      }
      if (post && path === "/delete") {
        if (!master) return forbidden();
        const { id, revision } = await body(req, 1024);
        const current = events.get(id);
        if (!current) return answer("Turnier nicht gefunden.", 404);
        if (current.revision !== revision)
          return answer(
            "Turnier wurde geändert. Bitte vor dem Löschen erneut prüfen.",
            409,
          );
        const result = db
          .prepare("DELETE FROM events WHERE id=? AND rev=?")
          .run(id, revision);
        if (!result.changes)
          return answer("Turnier konnte nicht gelöscht werden.", 409);
        shares.delete(id);
        events.delete(id);
        return answer(true);
      }
      const id = master ? req.headers["x-event"] : grant.id;
      const event = events.get(id);
      if (!event) return answer("Turnier nicht gefunden.", 404);
      const { t, revision } = event;
      const share = shares.get(id);
      const url = (s) => ({
        view: base + "/beamer#" + s.view,
        url: base + "/handy#" + s.phone,
        laptop: base + "/laptop#" + s.control,
      });
      if (master && post && path === "/share") {
        const { stop } = await body(req);
        if (!events.has(id)) return answer("Turnier nicht gefunden.", 404);
        if (stop) {
          shares.delete(id);
          return answer(null);
        }
        if (!share)
          shares.set(id, {
            id,
            view: token(),
            phone: token(),
            control: token(),
          });
        return answer(url(shares.get(id)));
      }
      const view = grant && auth === "Bearer " + grant.view;
      const phone = grant && auth === "Bearer " + grant.phone;
      if (get && path === "/boards" && phone) return answer(snapshot(t));
      if (get && path === "/state" && !phone) {
        const publicT = view
          ? { ...t, players: t.players.map(({ id, alias }) => ({ id, alias })) }
          : t;
        return answer({
          t: publicT,
          revision,
          session: master && share ? url(share) : undefined,
          view: !view && share ? url(share).view : undefined,
        });
      }
      if (!post || path !== "/result" || view) return forbidden();
      const cmd = await body(req);
      if (events.get(id) !== event || (grant && shares.get(id) !== grant))
        return answer("Spielstand geändert. Bitte erneut versuchen.", 409);
      let action = cmd.action;
      if (phone) {
        const g = snapshot(t).games.find((g) => g.id === cmd.id);
        if (!g || g.ready) return answer("Spiel nicht mehr aktiv.", 409);
        action = { kind: "score", index: g.index, rows: cmd.rows };
      } else if (cmd.revision !== revision)
        return answer("Spielstand geändert. Bitte erneut versuchen.", 409);
      const next = applyControl(t, action);
      if (next === t) return answer("Eingaben prüfen.", 409);
      let addition;
      if (
        master &&
        action.kind === "player" &&
        action.persist &&
        !t.players.some((p) => p.id === action.player.id)
      ) {
        try {
          addition = editProfiles(readProfiles(), {
            kind: "create",
            player: action.player,
          }).at(-1);
        } catch (e) {
          return answer(e.message, 409);
        }
      }
      save(next, addition);
      return answer("Gespeichert.");
    } catch (err) {
      if (err.code?.startsWith("ERR_SQLITE")) {
        console.error(err.message);
        return answer("Server konnte nicht speichern.", 500);
      }
      return answer("Ungültige Eingabe.", 400);
    }
  }
  try {
    for (const address of new Set([ip, "127.0.0.1"])) {
      const server = createServer(handle);
      await new Promise((ok, fail) => {
        server.once("error", fail);
        server.listen(port, address, ok);
      });
      servers.push(server);
      port = server.address().port;
    }
  } catch (err) {
    servers.forEach((s) => s.close());
    db.close();
    throw err;
  }
  base = "http://" + ip + ":" + port;
  const timer = setInterval(() => {
    try {
      advance();
    } catch (e) {
      console.error(e.message);
    }
  }, 500);
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    clearInterval(timer);
    servers.forEach((s) => {
      s.close();
      s.closeAllConnections();
    });
    db.close();
  }
  return { base, code, close };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const port = Number(process.env.DARTBASE_PORT || 5181);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw Error("Ungültiger Port");
  const localUrl = "http://127.0.0.1:" + port + "/";
  const openBrowser = () => {
    if (process.platform !== "win32" || !process.argv.includes("--open"))
      return;
    const child = spawn(
      join(process.env.SystemRoot, "System32", "rundll32.exe"),
      ["url.dll,FileProtocolHandler", localUrl],
      { windowsHide: true, stdio: "ignore" },
    );
    child.on("error", () =>
      console.log("Bitte im Browser öffnen: " + localUrl),
    );
    child.unref();
  };
  const server = await serve({
    port,
    ip: process.env.DARTBASE_IP || undefined,
  }).catch((error) => {
    if (error.code !== "EADDRINUSE") throw error;
    console.log(
      "Port " +
        port +
        " ist bereits belegt. Falls Dartbase läuft, findest du den Zugangscode unter " +
        localUrl,
    );
    process.exit(1);
  });
  openBrowser();
  console.log(
    "\nDartbase läuft. Dieses Fenster geöffnet lassen.\n\nDieser Laptop: " +
      localUrl +
      "\nAdresse für Laptop 2: " +
      server.base +
      "\nZugangscode: " +
      server.code +
      "\n\nNur im vertrauenswürdigen WLAN nutzen. Zum Beenden Strg+C.",
  );
  process.once("SIGINT", () => {
    server.close();
  });
}
