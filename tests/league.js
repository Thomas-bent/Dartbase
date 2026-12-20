import { chromium } from "playwright-core";
import { serve } from "../server.js";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtempSync } from "node:fs";
import assert from "node:assert/strict";
const server = await serve({
  ip: "127.0.0.1",
  port: 0,
  dir: mkdtempSync(join(tmpdir(), "dartbase-league-")),
});
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 840 } });
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.log(e);
  });
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const snap = (name) => p.screenshot({ path: "dist/league-" + name + ".png" });
  await p.goto(server.base);
  await click("Hier anmelden");
  await p.getByText("Beispielturnier · Masters 32").click();
  await click("Einstellungen");
  await p.getByLabel("Liga Spielmodus").selectOption("fixed");
  await p.getByLabel("Anzahl der Boards").fill("2");
  await p.getByLabel("Vorrundenanzeige").selectOption("recent");
  await click("Speichern");
  await p.getByText("2 Boards", { exact: true }).waitFor();
  await click("Paarungen festlegen");
  await p.getByLabel("Platz 1", { exact: true }).selectOption("demo-3");
  await snap("pairs");
  await click("Mit diesen Paarungen starten");
  await p.locator(".match").first().waitFor();
  assert.match(await p.locator(".match").first().innerText(), /Blitz/);
  await click("Turnieransicht");
  await click("Ergebnis eintragen");
  await click("1 : 1");
  await click("Ergebnis speichern");
  await p.locator(".recentRows .fixture").first().waitFor();
  assert.equal(await p.locator(".waiting").count(), 2);
  await click("Ergebnis eintragen");
  await click("2 : 0");
  await click("Ergebnis speichern");
  await p.locator(".recentRows .fixture").nth(1).waitFor();
  assert.deepEqual(
    (
      await p.locator(".rankScroll tbody td:last-child").allTextContents()
    ).slice(0, 4),
    ["3", "1", "1", "0"],
  );
  await snap("recent");
  await click("Turniereinstellungen");
  await p.getByLabel("Vorrundenanzeige").selectOption("round");
  await click("Speichern");
  await p.locator(".allRows").waitFor();
  assert.equal(await p.locator(".allRows .fixture").count(), 16);
  assert.equal(await p.locator(".allRows .onBoard").count(), 2);
  await p.locator(".allRows .onBoard").first().click();
  await p
    .locator(".allRows .onBoard")
    .first()
    .getByText(/Ergebnis/)
    .waitFor();
  await snap("round");
  assert.deepEqual(errors, []);
  console.log(
    "Manuelle Paarungen, Remis, Rangfolge und beide neuen Anzeigen bestanden",
  );
} finally {
  await browser.close();
  server.close();
}
