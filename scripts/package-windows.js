import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const tar = join(process.env.SystemRoot, "System32", "tar.exe");
const zip = (name, ...args) =>
  execFileSync(tar, ["-acf", name, ...args], { stdio: "inherit" });
// Official win-x64/node.exe from https://nodejs.org/dist/v24.16.0/SHASUMS256.txt
if (
  createHash("sha256").update(readFileSync(process.execPath)).digest("hex") !==
  "b3094d0b49f9ad602262a9921551737bb97637c05dd357a06ae98188d7290aa3"
)
  throw Error(
    "Zum Packen bitte die offizielle Node.js-Version 24.16.0 für Windows x64 verwenden.",
  );
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const paths = [];
for (const [path, pkg] of Object.entries(read("package-lock.json").packages)) {
  if (
    !path ||
    pkg.dev ||
    (pkg.os && !pkg.os.includes("win32")) ||
    (pkg.cpu && !pkg.cpu.includes("x64"))
  )
    continue;
  if (read(path + "/package.json").version !== pkg.version)
    throw Error(path + " bitte zuerst npm ci ausführen.");
  paths.push(path);
}
const payload = "Dartbase-Pakete.zip";
zip(
  payload,
  "--exclude=*.map",
  "--exclude=*.d.ts",
  "--exclude=*.d.mts",
  "--exclude=*.d.cts",
  "--exclude=umd",
  ...paths,
  "-C",
  "scripts",
  "node-v24.16.0-LICENSE.txt",
  "-C",
  dirname(process.execPath),
  "node.exe",
);
// Explicit allowlist: never ship the local database, recordings or test outputs.
zip(
  "Dartbase-Windows-x64.zip",
  payload,
  "Dartbase-Installieren.cmd",
  "Dartbase-Start.cmd",
  "Dartbase-Server.cmd",
  "ANLEITUNG.txt",
  "README.md",
  "package.json",
  "package-lock.json",
  "server.js",
  "phone-server.js",
  "vite.config.js",
  "index.html",
  "src",
  "public",
  "scripts",
  "tests",
);
console.log("Dartbase-Windows-x64.zip ist versandfertig.");
