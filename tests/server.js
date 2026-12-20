import { serve } from "../server.js";
import { chromium } from "playwright-core";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
const dir = mkdtempSync(join(tmpdir(), "dartbase-test-"));
const options = { ip: "127.0.0.1", port: 0, dir };
let server = await serve(options);
const browser = await chromium.launch();
const button = (p, name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const page = async () => {
  const p = await browser.newPage();
  p.setDefaultTimeout(6500);
  p.on("pageerror", console.error);
  return p;
};
async function login() {
  const p = await page();
  await p.route("**/info", (route) =>
    route.fulfill({ json: { base: server.base } }),
  );
  await p.goto(server.base);
  await p.getByLabel("Zugangscode").fill(server.code);
  await button(p, "Anmelden");
  await p.getByText("Beispielturnier · Masters 32").waitFor();
  return p;
}
try {
  assert.equal((await fetch(server.base + "/list")).status, 403);
  const p = await login();
  await button(p, "Neues Turnier");
  await p.getByLabel("Turniername").fill("Servercup");
  await p.getByLabel("Liga Spielmodus").selectOption("first");
  await p.getByLabel("Liga Gewinnlegs").fill("3");
  await p.getByLabel("Anzahl der Boards").fill("1");
  await p.getByLabel(/Automatischer Start/).fill("2");
  await button(p, "Turnier anlegen");
  for (const alias of ["Eagle", "Raven", "Lynx", "Fox"]) {
    await button(p, "Spieler hinzufügen");
    await p.fill("[name=name]", "Test " + alias);
    await p.fill("[name=alias]", alias);
    await button(p, "Hinzufügen");
    await p.locator("tbody").getByText(alias, { exact: true }).waitFor();
  }
  await button(p, "Turnier starten");
  await p.locator(".match").first().waitFor();
  const popup = p.waitForEvent("popup");
  await button(p, "Beamer öffnen");
  const display = await popup;
  display.setDefaultTimeout(6500);
  await display.locator(".audience").waitFor();
  await button(p, "Handy aktiv");
  const url = await p.getByLabel("Handy-Link").inputValue();
  await button(p, "Schließen");
  const phone = await page();
  await phone.goto(url);
  await phone.locator(".board").first().click();
  await phone.locator("input").nth(0).fill("3");
  await phone.locator("input").nth(1).fill("1");
  await button(phone, "Ergebnis speichern");
  await display.locator(".countdown").waitFor();
  await Promise.all([p.close(), phone.close(), display.close()]);
  await new Promise((r) => setTimeout(r, 3000));
  const auth = await (
    await fetch(server.base + "/login", {
      method: "POST",
      body: JSON.stringify({ code: server.code }),
    })
  ).json();
  const headers = { authorization: "Bearer " + auth.key };
  const list = await (await fetch(server.base + "/list", { headers })).json();
  const state = await (
    await fetch(server.base + "/state", {
      headers: { ...headers, "x-event": list[0].id },
    })
  ).json();
  assert.equal(state.t.league[0][1].ready, false);
  assert.deepEqual(state.t.league[0][0].score, [3, 1]);
  server.close();
  server = await serve(options);
  const reopened = await login();
  await reopened.getByText("Servercup").click();
  await reopened.getByText("Ergebnis ändern").waitFor();
  console.log("Server, Handy, Beamer, Zeitsteuerung und Neustart bestanden");
} finally {
  await browser.close();
  server.close();
}
