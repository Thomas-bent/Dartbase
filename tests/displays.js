import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
const browser = await chromium.launch();
try {
  const host = await browser.newPage();
  const click = (p, name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const errors = [];
  const watch = (p) => {
    p.setDefaultTimeout(7500);
    p.on("pageerror", (e) => {
      errors.push(e);
      console.error(e);
    });
  };
  watch(host);
  await host.goto(server.resolvedUrls.local[0]);
  await host.getByText("Beispielturnier · Masters 32").click();
  const popup = host.waitForEvent("popup");
  await click(host, "Beamer öffnen");
  const display = await popup;
  watch(display);
  await display.locator(".audience").waitFor();
  await click(host, "Laptop verbinden");
  await host
    .getByLabel("Netzwerkadresse des Laptops")
    .selectOption("127.0.0.1");
  await click(host, "WLAN-Freigabe starten");
  const viewURL = await host.getByLabel("Zuschauer-Link").inputValue();
  await click(host, "Turnierleitung");
  const adminURL = await host.getByLabel("Turnierleitung-Link").inputValue();
  await click(host, "Schließen");
  const admin = await browser.newPage();
  const audience = await browser.newPage();
  watch(admin);
  watch(audience);
  await Promise.all([admin.goto(adminURL), audience.goto(viewURL)]);
  await click(admin, "Turnier starten");
  await host
    .getByText("Runde 1", { exact: true })
    .first()
    .waitFor({ state: "attached" });
  await click(host, "Einstellungen");
  for (const p of [display, audience]) {
    await p.locator(".laneScroll article").first().waitFor();
    assert.equal(await p.locator("dialog").count(), 0);
    assert.equal(await p.getByText("Ergebnis eintragen").count(), 0);
    assert.equal(await p.getByText("Lena Weiß").count(), 0);
    assert.equal(await p.locator(".rankScroll .boardBadge").count(), 8);
  }
  await click(host, "Schließen");
  const match = admin.locator(".match").first();
  await match.click();
  await admin.locator("[name=legs]").nth(0).fill("2");
  await admin.locator("[name=legs]").nth(1).fill("0");
  await click(admin, "Ergebnis speichern");
  for (const p of [host, display, audience, admin])
    await p.locator(".countdown").first().waitFor();
  await display.screenshot({ path: "dist/test-screen.png" });
  const res = await audience.request.post(new URL("/result", viewURL).href, {
    headers: { Authorization: "Bearer " + new URL(viewURL).hash.slice(1) },
    data: {},
  });
  assert.equal(res.status(), 403);
  await click(host, "Laptop verbinden");
  await click(host, "Freigabe beenden");
  await audience.getByText(/Verbindung unterbrochen/).waitFor();
  assert.deepEqual(errors, []);
  console.log("Beamer und Laptop bestanden");
} finally {
  await browser.close();
  server.httpServer.close();
}
