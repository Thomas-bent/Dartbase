import { serve } from "../server.js";
import { chromium } from "playwright-core";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
const opts = {
  dir: mkdtempSync(join(tmpdir(), "dart-options-")),
  ip: "127.0.0.1",
  port: 0,
};
let server = await serve(opts);
const browser = await chromium.launch();
try {
  const p = await browser.newPage();
  p.on("pageerror", console.error);
  p.setDefaultTimeout(4500);
  const b = (name) => p.getByRole("button", { name, exact: true }).first();
  const click = (name) => b(name).click();
  await p.goto(server.base);
  assert.equal((await fetch(server.base + "/players")).status, 403);
  await click("Hier anmelden");
  await click("Darkmode aktivieren");
  await p.reload();
  await b("Hellen Modus aktivieren").waitFor();
  await click("Neues Turnier");
  await p.getByLabel("Turniername").fill("Test A");
  await click("Liga + Turnierbaum");
  await p.getByLabel("Spieler in der K.-o.-Runde").fill("2");
  await p.getByLabel("Bei Punktgleichheit").selectOption("manual");
  await p.getByLabel("Aktive Spiele im K.-o.-Modus ausblenden").check();
  await click("Turnier anlegen");
  for (const alias of ["Alpha", "Bravo", "Charlie", "Delta"]) {
    await click("Spieler hinzufügen");
    await p.fill("[name=name]", "Test " + alias);
    await p.fill("[name=alias]", alias);
    await click("Hinzufügen");
    await p.locator("tbody").getByText(alias, { exact: true }).waitFor();
  }
  await click("Turnier starten");
  const popup = p.waitForEvent("popup");
  await click("Beamer öffnen");
  const view = await popup;
  view.setDefaultTimeout(5000);
  await view.locator(".leftSide").waitFor();
  for (let i = 0; i < 2; i++) {
    await p.locator(".match").nth(i).click();
    await click("1 : 1");
    await click("Ergebnis speichern");
    await p.locator("dialog").waitFor({ state: "hidden" });
  }
  await click("K.-o.-Runde");
  assert.ok(await b("Turnierbaum erstellen").isDisabled());
  await p.getByLabel("Alpha").check();
  await p.getByLabel("Delta").check();
  await p.screenshot({ path: "dist/manual.png" });
  await click("Turnierbaum erstellen");
  await p.locator(".match").first().waitFor();
  assert.match(await p.locator(".match").first().innerText(), /Alpha/);
  await view.locator(".graphOnly .graph").waitFor();
  assert.equal(await view.locator(".leftSide").count(), 0);
  await click("Einstellungen");
  await p.getByLabel("Aktive Spiele im K.-o.-Modus ausblenden").uncheck();
  await click("Speichern");
  await view.locator(".leftSide").waitFor();
  await click("Alle Turniere");
  await click("Neues Turnier");
  await p.getByLabel("Turniername").fill("Test B");
  await click("Turnier anlegen");
  await click("Aus Verzeichnis");
  await p.getByLabel("Alpha").check();
  await p.getByLabel("Delta").check();
  assert.match(await p.locator(".directory").innerText(), /0 \/ 1 \/ 0/);
  await p.screenshot({ path: "dist/directory.png" });
  await click("Auswahl hinzufügen (2)");
  await p.locator("tbody tr").nth(1).waitFor();
  await p.screenshot({ path: "dist/dark.png" });
  await click("Spieler hinzufügen");
  await p.fill("[name=name]", "Gast");
  await p.fill("[name=alias]", "Visitor");
  await p.getByLabel("Im Spielerverzeichnis speichern").uncheck();
  await click("Hinzufügen");
  await p.locator("tbody").getByText("Visitor").waitFor();
  await click("Alle Turniere");
  await click("Spielerverzeichnis");
  await click("Spieler erstellen");
  await p.fill("[name=name]", "Lisa");
  await p.fill("[name=alias]", "Silver");
  await click("Spieler erstellen");
  await b("Silver bearbeiten").waitFor();
  await click("Alpha bearbeiten");
  await p.fill("[name=alias]", "Gold");
  await click("Speichern");
  await b("Gold bearbeiten").waitFor();
  await click("Bravo löschen");
  await click("Abbrechen");
  await click("Bravo löschen");
  await click("Spieler löschen");
  await b("Silver bearbeiten").waitFor();
  await p.screenshot({ path: "dist/profiles.png" });
  await p.close();
  server.close();
  server = await serve(opts);
  const q = await browser.newPage();
  await q.goto(server.base);
  await q.getByText("Hier anmelden").click();
  await q.getByText("Spielerverzeichnis").click();
  await q.locator(".directory").waitFor();
  assert.match(await q.locator(".directory").innerText(), /2 Turniere/);
  const saved = await q.locator(".directory").innerText();
  assert.match(saved, /Silver/);
  assert.match(saved, /Gold/);
  assert.doesNotMatch(saved, /Bravo|Alpha ·|Visitor/);
  await q.getByRole("button", { name: "Schließen" }).click();
  await q.getByText("Test A", { exact: true }).click();
  await q.getByRole("button", { name: "Übersicht", exact: true }).click();
  await q
    .locator("tbody")
    .getByText("Bravo", { exact: true })
    .waitFor({ timeout: 4000 });
  q.setDefaultTimeout(5000);
  const press = (name) => q.getByRole("button", { name, exact: true }).click();
  await press("Alle Turniere");
  await press("Test A löschen");
  await press("Abbrechen");
  for (const name of ["Test A", "Test B", "Beispielturnier · Masters 32"]) {
    await press(name + " löschen");
    await press("Turnier löschen");
    await q.locator("dialog").waitFor({ state: "hidden" });
  }
  await q.getByText("Dein erstes Turnier").waitFor();
  await press("Spielerverzeichnis");
  await q.getByText("Gold", { exact: true }).waitFor();
  assert.doesNotMatch(
    await q.locator(".directory").innerText(),
    /[1-9] Turnier/,
  );
  await q.close();
  server.close();
  server = await serve(opts);
  const fresh = await browser.newPage();
  await fresh.goto(server.base);
  await fresh.getByText("Hier anmelden").click();
  await fresh.getByText("Dein erstes Turnier").waitFor({ timeout: 5000 });
  console.log(
    "Darkmode, manuelle Qualifikation und Spielerübernahme nach Neustart bestanden",
  );
} finally {
  await browser.close();
  server.close();
}
