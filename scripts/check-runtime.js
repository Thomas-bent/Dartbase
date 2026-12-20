import { readFileSync, accessSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
if (process.version !== "v24.16.0" || process.arch !== "x64")
  throw Error("Falsche Node-Version");
const packages = read("package-lock.json").packages;
for (const [path, pkg] of Object.entries(packages)) {
  if (
    !path ||
    pkg.dev ||
    (pkg.os && !pkg.os.includes("win32")) ||
    (pkg.cpu && !pkg.cpu.includes("x64"))
  )
    continue;
  if (read(".runtime/" + path + "/package.json").version !== pkg.version)
    throw Error(path + " fehlt oder ist veraltet");
}
accessSync(".runtime/node_modules/@esbuild/win32-x64/esbuild.exe");
if (process.argv.includes("--full")) {
  new DatabaseSync(":memory:").close();
  const { bundle } = await import("../phone-server.js");
  await bundle();
}
