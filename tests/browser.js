import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
let browser;
try {
  browser = await chromium.launch();
  const p = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.error(e);
  });
  p.setDefaultTimeout(3500);
  await p.goto(server.resolvedUrls.local[0]);
  const button = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const snap = async (name) => {
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: "dist/test-" + name + ".png" });
  };
  await snap("home");
  await button("Spielerverzeichnis");
  await button("Spieler erstellen");
  await p.fill("[name=name]", "Test");
  await p.fill("[name=alias]", "Shadow");
  await button("Spieler erstellen");
  await button("Shadow bearbeiten");
  await p.fill("[name=alias]", "Bolt");
  await button("Speichern");
  await p.reload();
  await button("Spielerverzeichnis");
  await button("Bolt löschen");
  await button("Spieler löschen");
  await p.reload();
  await button("Spielerverzeichnis");
  await p.getByText("Noch keine Spieler gespeichert.").waitFor();
  await button("Schließen");
  await p.getByText("Beispielturnier · Masters 32").click();
  assert.equal(await p.locator("tbody tr").count(), 32);
  assert.equal(
    await p.locator("tbody .identity b").first().innerText(),
    "Night Owl",
  );
  await button("Einstellungen");
  assert.equal(
    await p.getByLabel("Finale Gewinnsätze", { exact: true }).inputValue(),
    "3",
  );
  await snap("rules");
  await button("Schließen");
  await button("Alle Turniere");
  await p.setViewportSize({ width: 375, height: 812 });
  await snap("mobile");
  await p
    .locator("h3")
    .getByText("Liga + Turnierbaum", { exact: true })
    .click();
  await p.getByLabel("Turniername").fill("Clubcup");
  await p.getByLabel("Ligarunden").selectOption("fixed");
  await p.getByLabel("Rundenzahl", { exact: true }).fill("2");
  await p.getByLabel("Spieler in der K.-o.-Runde").fill("4");
  await p.getByLabel("Liga Spielmodus").selectOption("first");
  await p.getByLabel("Liga Gewinnlegs").fill("3");
  await p.getByLabel("Finale Spielmodus", { exact: true }).selectOption("sets");
  await p.getByLabel("Finale Gewinnsätze", { exact: true }).fill("2");
  await p.getByLabel(/Automatischer Start/).fill("2");
  await button("Turnier anlegen");
  await p.reload();
  for (let i = 1; i <= 8; i++) {
    await button("Spieler hinzufügen");
    await p.fill("input[name=name]", "Spieler " + i);
    await p.fill("input[name=alias]", "Pro " + i);
    await button("Hinzufügen");
  }
  await button("Turnier starten");
  await p.setViewportSize({ width: 1366, height: 850 });
  await button("Turnieransicht");
  await snap("arena");
  assert.equal(await p.locator(".rankScroll .boardBadge").count(), 4);
  assert.equal(await p.locator(".waiting").count(), 2);
  const score = async (n) => {
    for (let i = 0; i < n; i++) {
      if (await p.getByText("Spiel starten", { exact: true }).count())
        await button("Spiel starten");
      await button("Ergebnis eintragen");
      await p.locator("[name=legs]").nth(0).fill("3");
      await p.locator("[name=legs]").nth(1).fill("1");
      await button("Ergebnis speichern");
    }
  };
  await score(1);
  await snap("queue");
  assert.equal(await p.locator(".rankScroll .boardBadge").count(), 2);
  await p.locator(".countdown").waitFor({ state: "detached", timeout: 4500 });
  assert.equal(await p.locator(".rankScroll .boardBadge").count(), 4);
  await score(3);
  await button("Nächste Runde");
  await score(4);
  assert.equal(await p.getByText("Nächste Runde").count(), 0);
  await button("K.-o.-Runde");
  await button("Turnierbaum erstellen");

  await snap("tree");
  assert.equal(await p.locator(".graph svg rect").count(), 3);
  await score(2);
  await button("Nächste Runde");
  await button("Ergebnis eintragen");
  const inputs = p.locator("[name=legs]");
  for (const [i, v] of [3, 2, 0, 3, 3, 2].entries())
    await inputs.nth(i).fill(String(v));
  await snap("final");
  await button("Ergebnis speichern");
  await p.reload();
  await p.getByText("Turniersieg").waitFor();
  await button("Alle Turniere");
  await p.getByText("Beispielturnier · Masters 32").click();
  await button("Einstellungen");
  await button("Turnierbaum");
  await button("Speichern");
  await button("Turnier starten");
  const verifyTree = async (count = 31) => {
    const graph = p.locator(".graph");
    assert.equal(await graph.locator("svg rect").count(), count);
    assert.ok(
      await graph.evaluate((el) => {
        const svg = el.querySelector("svg").getBoundingClientRect();
        return (
          svg.width > 100 &&
          svg.height > 40 &&
          el.scrollWidth <= el.clientWidth + 1 &&
          el.scrollHeight <= el.clientHeight + 1 &&
          [...el.querySelectorAll("rect")].every((node) => {
            const r = node.getBoundingClientRect();
            return (
              r.left >= svg.left &&
              r.right <= svg.right &&
              r.top >= svg.top &&
              r.bottom <= svg.bottom
            );
          })
        );
      }),
    );
  };
  await verifyTree();
  await button("Turnieransicht");
  await verifyTree();
  await snap("large-tree");
  await button("Vollbild beenden");
  await p.waitForFunction(() => !document.fullscreenElement);
  await p.setViewportSize({ width: 390, height: 844 });
  await verifyTree();
  const { start, schedule } = await import("../src/tournament.js");
  const id = "large-test";
  const t = schedule(
    start({
      id,
      name: "128er Feld",
      mode: "ko",
      tree: [],
      league: [],
      players: Array.from({ length: 128 }, (_, i) => ({
        id: String(i),
        alias: "Pro " + i,
        name: "Spieler " + i,
      })),
    }),
  );
  await p.evaluate(
    (data) => localStorage.setItem("dartbase.v1", JSON.stringify(data)),
    { list: [t], active: id },
  );
  await p.reload();
  await verifyTree(127);
  await p.setViewportSize({ width: 1280, height: 720 });
  await button("Turnieransicht");
  await verifyTree(127);
  await button("Turniereinstellungen");
  await p.getByLabel("Aktive Spiele im K.-o.-Modus ausblenden").check();
  await button("Speichern");
  await p.locator(".graphOnly").waitFor();
  assert.equal(await p.locator(".leftSide").count(), 0);
  await verifyTree(127);
  await button("Turnieransicht schließen");
  await button("Alle Turniere");
  await button("Beispielturnier · Masters 32 löschen");
  await button("Turnier löschen");
  await p.reload();
  await p.getByText("128er Feld").waitFor();
  assert.equal(await p.locator(".eventCard").count(), 1);
  assert.deepEqual(errors, []);
  console.log("Browser-Test bestanden");
} finally {
  await browser?.close();
  server.httpServer.close();
}
