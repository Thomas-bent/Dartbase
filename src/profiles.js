import { standings } from "./tournament.js";
export function initialProfiles(list) {
  return remember(
    [],
    list.flatMap((t) => t.players.filter((p) => !p.id.startsWith("demo-"))),
  );
}
export function editProfiles(profiles, { kind, player }) {
  const { id, name, alias } = player;
  const old = profiles.find((p) => p.id === id);
  if (
    !["create", "edit", "delete"].includes(kind) ||
    (kind === "create" ? !!old : !old)
  )
    throw Error("Verzeichnis geändert. Bitte erneut öffnen.");
  if (kind === "delete") return profiles.filter((p) => p.id !== id);
  if (
    typeof id !== "string" ||
    !/^(?!demo-)[a-zA-Z0-9-]{1,64}$/.test(id) ||
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 45 ||
    typeof alias !== "string" ||
    !alias.trim() ||
    alias.length > 35
  )
    throw Error("Bitte Namen und Künstlernamen prüfen.");
  if (
    profiles.some(
      (p) =>
        p.id !== id && p.alias.toLowerCase() === alias.trim().toLowerCase(),
    )
  )
    throw Error(
      "Künstlername bereits im Verzeichnis. Bitte „Aus Verzeichnis“ verwenden oder nur für dieses Turnier hinzufügen.",
    );
  return remember(profiles, [{ id, name: name.trim(), alias: alias.trim() }]);
}
export function remember(profiles = [], updates) {
  const map = new Map(profiles.map((p) => [p.id, p]));
  for (const { id, name, alias } of updates) map.set(id, { id, name, alias });
  return [...map.values()];
}
export function directory(list, profiles = []) {
  const byId = new Map();
  function add({ id, name, alias }) {
    if (!byId.has(id))
      byId.set(id, {
        id,
        name,
        alias,
        events: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        legs: 0,
        against: 0,
      });
    return byId.get(id);
  }
  for (const p of profiles) add(p);
  for (const t of list) {
    for (const p of standings(t, true)) {
      const row = byId.get(p.id);
      if (!row) continue;
      row.events++;
      for (const key of ["won", "drawn", "lost", "legs", "against"])
        row[key] += p[key];
    }
  }
  return [...byId.values()].sort((a, b) =>
    a.alias.localeCompare(b.alias, "de"),
  );
}
