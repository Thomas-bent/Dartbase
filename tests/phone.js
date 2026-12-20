import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
const browser = await chromium.launch();
try {
  const host = await browser.newPage();
  const click = (p, name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  host.setDefaultTimeout(7500);
  await host.goto(server.resolvedUrls.local[0]);
  await host.getByText("Beispielturnier · Masters 32").click();
  await click(host, "Turnier starten");
  await click(host, "Turnieransicht");
  await click(host, "Handy verbinden");
  await host
    .getByLabel("Netzwerkadresse des Laptops")
    .selectOption("127.0.0.1");
  await click(host, "QR-Code anzeigen");
  const url = await host.getByLabel("Handy-Link").inputValue();
  await click(host, "Schließen");
  const phones = await Promise.all(
    [1, 2].map(async () => {
      const p = await browser.newPage({
        viewport: { width: 375, height: 812 },
      });
      p.setDefaultTimeout(7000);
      await p.goto(url);
      await p.locator(".board").first().click();
      await p.locator("input").nth(0).fill("2");
      await p.locator("input").nth(1).fill("1");
      return p;
    }),
  );
  await phones[0].screenshot({ path: "dist/test-phone.png" });
  const results = await Promise.all(
    phones
      .map((p) =>
        p
          .waitForResponse((r) => r.url().endsWith("/result"))
          .then((r) => r.status()),
      )
      .concat(phones.map((p) => click(p, "Ergebnis speichern"))),
  );
  assert.deepEqual(results.slice(0, 2).sort(), [200, 409]);
  await host.locator(".countdown").waitFor();
  assert.equal(await host.locator(".waiting").count(), 11);
  assert.equal(await host.locator(".rankScroll .boardBadge").count(), 6);
  assert.equal(
    await host.evaluate(
      () =>
        JSON.parse(
          localStorage.getItem("dartbase.v1"),
        ).list[0].league[0].filter((g) => g.score).length,
    ),
    1,
  );
  await click(host, "Handy verbinden");
  await click(host, "Freigabe beenden");
  console.log("Handy-Test bestanden");
} finally {
  await browser.close();
  server.httpServer.close();
}
