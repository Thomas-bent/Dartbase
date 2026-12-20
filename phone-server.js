import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { resolve } from "node:path";

// Keep the offline Windows installation independent of the development tree.
const portable = process.env.DARTBASE_PORTABLE === "1";
const modules = resolve(".runtime/node_modules");
const { build } = createRequire(
  portable ? resolve(".runtime/entry.js") : import.meta.url,
)("esbuild");

export function addresses() {
  return Object.values(networkInterfaces())
    .flat()
    .filter(
      (a) =>
        a.family === "IPv4" &&
        /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address),
    )
    .map((a) => a.address)
    .sort(
      (a, b) =>
        Number(b.startsWith("192.168.")) - Number(a.startsWith("192.168.")),
    )
    .concat("127.0.0.1");
}
const token = () => randomBytes(24).toString("base64url");
function send(res, status, value) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(value));
}
export async function body(req, limit = 100000) {
  let data = "";
  req.setEncoding("utf8");
  for await (const chunk of req) {
    data += chunk;
    if (data.length > limit) throw Error("too large");
  }
  return JSON.parse(data);
}

// Serve dedicated client bundles only. The Vite server stays on loopback.
export async function bundle() {
  const nodePaths = portable ? [modules] : [];
  const result = await build({
    nodePaths,
    entryPoints: ["src/phone.jsx"],
    bundle: true,
    write: false,
    minify: true,
    outdir: "phone",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const assets = new Map([
    [
      "/",
      [
        "text/html; charset=utf-8",
        '<!doctype html><html lang="de"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Dartbase · Boards</title><link rel="stylesheet" href="/phone.css"><div id="root"></div><script src="/phone.js"></script></html>',
      ],
    ],
  ]);
  for (const file of result.outputFiles) {
    const css = file.path.endsWith(".css");
    assets.set(css ? "/phone.css" : "/phone.js", [
      css ? "text/css" : "text/javascript",
      file.contents,
    ]);
  }
  const screens = await build({
    nodePaths,
    entryPoints: ["src/main.jsx"],
    bundle: true,
    write: false,
    minify: true,
    outdir: "screens",
    external: ["/arena.png"],
    loader: { ".woff2": "dataurl" },
    define: { "process.env.NODE_ENV": '"production"' },
  });
  for (const file of screens.outputFiles) {
    const css = file.path.endsWith(".css");
    assets.set(css ? "/screen.css" : "/screen.js", [
      css ? "text/css" : "text/javascript",
      file.contents,
    ]);
  }
  assets.set("/arena.png", ["image/png", await readFile("public/arena.png")]);
  const html = assets
    .get("/")[1]
    .replaceAll("/phone.", "/screen.")
    .replace("Boards", "Turnier");
  for (const path of ["/laptop", "/beamer"])
    assets.set(path, ["text/html; charset=utf-8", html]);
  return assets;
}
export function attachPhone(vite) {
  let session = null;
  function stop() {
    if (!session) return;
    const prev = session;
    session = null;
    clearTimeout(prev.expire);
    for (const entry of prev.pending.values())
      entry.finish(410, "Verbindung beendet.");
    prev.server.close();
    prev.server.closeIdleConnections();
  }
  function renew(s) {
    clearTimeout(s.expire);
    s.expire = setTimeout(() => {
      if (session === s) stop();
    }, 45000);
    s.last = Date.now();
  }
  async function start(ip) {
    const assets = await bundle();
    const s = {
      owner: token(),
      secret: token(),
      control: token(),
      viewer: token(),
      pending: new Map(),
      state: null,
    };
    s.server = createServer(async (req, res) => {
      try {
        if (session !== s) return send(res, 410, "Sitzung beendet.");
        const asset = assets.get(req.url);
        if (asset && req.method === "GET") {
          res.writeHead(200, {
            "Content-Type": asset[0],
            "Cache-Control": "no-store",
            "Content-Security-Policy":
              "default-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; frame-ancestors 'none'; base-uri 'none'",
            "Referrer-Policy": "no-referrer",
          });
          return res.end(asset[1]);
        }
        const auth = req.headers.authorization;
        const admin = auth === "Bearer " + s.control;
        const viewer = auth === "Bearer " + s.viewer;
        if (!admin && !viewer && auth !== "Bearer " + s.secret)
          return send(res, 403, "Ungültiger QR-Code.");
        if (Date.now() - s.last > 8000 || !s.state)
          return send(res, 503, "Laptop nicht erreichbar.");
        if ((admin || viewer) && req.method === "GET" && req.url === "/state") {
          const t = s.tournament;
          if (!t) return send(res, 503, "Turnier wird geladen.");
          const publicView = {
            ...t,
            players: t.players.map(({ id, alias }) => ({ id, alias })),
          };
          return send(res, 200, {
            t: admin ? t : publicView,
            revision: s.revision,
            view: admin ? s.base + "/beamer#" + s.viewer : undefined,
          });
        }
        if (viewer) return send(res, 403, "Nur Anzeige.");
        if (req.method === "GET" && req.url === "/boards")
          return send(res, 200, s.state);
        if (req.method !== "POST" || req.url !== "/result")
          return send(res, 404, "Unbekannte Anfrage.");
        const cmd = await body(req);
        if (admin) {
          if (!cmd.action || cmd.revision !== s.revision || s.pending.size)
            return send(
              res,
              409,
              "Spielstand geändert. Bitte erneut versuchen.",
            );
        } else {
          if (session !== s) return send(res, 410, "Verbindung beendet.");
          if (
            !s.state.games.some((g) => g.id === cmd.id) ||
            [...s.pending.values()].some((e) => e.cmd.id === cmd.id)
          )
            return send(
              res,
              409,
              "Spiel bereits bearbeitet. Bitte Boards prüfen.",
            );
          if (
            !Array.isArray(cmd.rows) ||
            cmd.rows.length > 197 ||
            cmd.rows.some(
              (r) =>
                !Array.isArray(r) ||
                r.length !== 2 ||
                !r.every(Number.isInteger),
            )
          )
            return send(res, 400, "Ungültiges Ergebnis.");
        }
        const request = token();
        const finish = (status, msg) => {
          clearTimeout(timer);
          s.pending.delete(request);
          send(res, status, msg);
        };
        const timer = setTimeout(
          () => finish(504, "Keine Bestätigung. Bitte am Laptop prüfen."),
          12000,
        );
        s.pending.set(request, {
          cmd: admin
            ? { request, action: cmd.action, revision: cmd.revision }
            : { id: cmd.id, rows: cmd.rows, request },
          finish,
        });
      } catch {
        send(res, 400, "Eingabe nicht lesbar.");
      }
    });
    s.server.requestTimeout = 15000;
    await new Promise((resolve, reject) => {
      s.server.once("error", reject);
      s.server.listen(0, ip, resolve);
    });
    stop();
    s.base = "http://" + ip + ":" + s.server.address().port;
    session = s;
    renew(s);
    return {
      owner: s.owner,
      url: s.base + "/#" + s.secret,
      laptop: s.base + "/laptop#" + s.control,
      view: s.base + "/beamer#" + s.viewer,
    };
  }
  vite.httpServer?.once("close", stop);
  vite.middlewares.use("/__handy", async (req, res) => {
    if (
      !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
        req.socket.remoteAddress,
      ) ||
      !/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host) ||
      req.method !== "POST" ||
      req.headers.origin !== "http://" + req.headers.host ||
      req.headers["x-dartbase"] !== "host"
    )
      return send(res, 403, "Nur lokal verfügbar.");
    try {
      const data = await body(req, 8000000);
      if (data.action === "addresses") return send(res, 200, addresses());
      if (data.action === "start" && addresses().includes(data.ip))
        return send(res, 200, await start(data.ip));
      if (!session || session.owner !== data.owner)
        return send(res, 410, "Freigabe beendet.");
      if (data.action === "stop") {
        stop();
        return send(res, 200, true);
      }
      if (data.action !== "sync") return send(res, 400, "Ungültige Anfrage.");
      const s = session;
      renew(s);
      s.state = data.state;
      if (data.tournament) {
        s.tournament = data.tournament;
        s.revision = data.revision;
      }
      for (const { request, error } of data.replies)
        s.pending
          .get(request)
          ?.finish(error ? 409 : 200, error || "Ergebnis gespeichert.");
      send(
        res,
        200,
        [...s.pending.values()].map((e) => e.cmd),
      );
    } catch {
      send(res, 500, "Verbindung nicht möglich. Netzwerk prüfen.");
    }
  });
}
