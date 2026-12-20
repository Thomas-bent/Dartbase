import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
const cwd = mkdtempSync(join(tmpdir(), "Dartbase Test ü "));
const host = "127.0.0.1";
const probe = createServer();
await new Promise((r) => probe.listen(0, host, r));
const port = probe.address().port;
await new Promise((r) => probe.close(r));
const base = "http://" + host + ":" + port;
const env = {
  ...process.env,
  Path: join(process.env.SystemRoot, "System32"),
  DARTBASE_IP: host,
  DARTBASE_PORT: String(port),
};
delete env.PATH;
delete env.NODE_PATH;
execFileSync("tar.exe", ["-xf", "Dartbase-Windows-x64.zip", "-C", cwd]);
for (const dir of [
  ".dartbase",
  ".runtime",
  "node_modules",
  "demoaufnahme",
  "dist",
])
  assert.ok(!existsSync(join(cwd, dir)));
const run = (script) =>
  spawn(process.env.ComSpec, ["/d", "/c", script], {
    cwd,
    env,
    windowsHide: true,
    stdio: ["pipe", "pipe", "pipe"],
  });
async function launch() {
  const child = run("Dartbase-Start.cmd --no-browser");
  let output = "";
  child.stdout.on("data", (s) => (output += s));
  child.stderr.on("data", (s) => (output += s));
  child.stdin.end("\n");
  const exit = new Promise((r) => child.once("exit", r));
  for (
    let i = 0;
    i < 600 && !output.includes("Zugangscode:") && child.exitCode === null;
    i++
  )
    await delay(200);
  if (!output.includes("Zugangscode:")) throw Error(output);
  const { code } = await (await fetch(base + "/info")).json();
  const { key } = await (
    await fetch(base + "/login", {
      method: "POST",
      body: JSON.stringify({ code }),
    })
  ).json();
  const headers = { Authorization: "Bearer " + key };
  try {
    assert.equal((await fetch(base + "/screen.js")).status, 200);
    assert.equal(
      (await (await fetch(base + "/list", { headers })).json()).length,
      1,
    );
  } finally {
    await fetch(base + "/stop", { method: "POST", headers, body: "{}" });
    assert.equal(await exit, 0);
  }
  return output.includes("offline im aktuellen Ordner");
}
assert.equal(await launch(), true);
assert.equal(await launch(), false);
console.log("Offline-Erststart und zweiter Start bestanden.");
const install = run("Dartbase-Installieren.cmd");
install.stdin.end("\n");
install.stderr.pipe(process.stderr);
assert.equal(await new Promise((r) => install.once("exit", r)), 0);
console.log("Separate Einrichtung bestanden.");
