import { library } from "./library.ts";
import { rank } from "./game.ts";
import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const server = createServer((req, res) => {
  const f = req.url === "/" ? "index.html" : req.url.slice(1);
  if (
    ![
      "index.html",
      "sw.js",
      "manifest.webmanifest",
      "icon-192.png",
      "icon-512.png",
    ].includes(f)
  ) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader(
    "content-type",
    f === "index.html"
      ? "text/html"
      : f === "sw.js"
        ? "text/javascript"
        : f.includes("png")
          ? "image/png"
          : "application/manifest+json",
  );
  res.end(readFileSync("dist/" + f));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1440, height: 940 } });
const errors = [];
page.on("requestfailed", (r) => console.log("requête", r.url().slice(0, 100)));
page.on("pageerror", (e) => {
  errors.push(e);
  console.log(e.message);
});
page.on("console", (e) => {
  if (e.type() === "error") console.log(e.text().slice(0, 200));
});
page.setDefaultTimeout(5000);
const click = (name) =>
  page.getByRole("button", { name, exact: true }).first().click();
const menu = async (name) => {
  if (await page.locator(".mobilebar").isVisible()) await click("Menu");
  await page.locator(".rail").getByText(name, { exact: true }).click();
};
const state = () =>
  page.evaluate(async () => {
    const db = await new Promise((r) => {
      const x = indexedDB.open("TavlaTrainer");
      x.onsuccess = () => r(x.result);
    });
    return new Promise((r) => {
      const x = db.transaction("games").objectStore("games").get("profile");
      x.onsuccess = () => r(x.result);
    });
  });
try {
  await page.goto(
    process.argv[2] || "http://127.0.0.1:" + server.address().port + "/",
  );
  await page.waitForSelector(".hero");
  await page.waitForTimeout(500);
  await page.screenshot({ path: "desktop.png" });
  if (!process.argv[2]) {
    await page.evaluate(() =>
      Promise.race([
        navigator.serviceWorker.ready.then(() => true),
        new Promise((_, reject) => setTimeout(() => reject("PWA"), 4000)),
      ]),
    );
    await page.context().setOffline(true);
    await page.reload();
    await page.waitForSelector(".hero");
    console.log("Hors ligne OK");
  }
  await menu("Bots");
  await click("Défier Sultan");
  await click("Lancer les dés");
  await page.waitForTimeout(3500);
  assert.equal(await page.getByText("Relancer le moteur").count(), 0);
  await menu("Jouer");
  await click("Jouer à deux sur cet appareil");
  await click("Commencer");
  await page.setViewportSize({ width: 390, height: 844 });
  await click("Lancer les dés");
  await click("Meilleur coup");
  await page.waitForSelector("path[marker-end]");
  await page.screenshot({ path: "mobile.png" });
  const box = await page.locator(".board").boundingBox();
  const xy = (x, y) => [
    box.x + (x * box.width) / 900,
    box.y + (y * box.height) / 680,
  ];
  const path = await page.locator("path[marker-end]").first().getAttribute("d");
  const [x, y, , , u, v] = path.match(/[0-9.]+/g).map(Number);
  await page.mouse.move(...xy(x, y));
  await page.mouse.down();
  await page.mouse.move(...xy(u, v), { steps: 5 });
  await page.mouse.up();
  await click("Annuler");
  await page.mouse.click(...xy(x, y));
  await page.mouse.click(...xy(u, v));
  await page.waitForTimeout(150);
  const data = await state();
  assert.equal(data.current.m.length, 1);
  await page.reload();
  await click("Reprendre la partie");
  await click("Annuler");
  const p = Array(26).fill(0);
  p[1] = 1;
  p[19] = -15;
  Object.assign(data.current, {
    bot: 2,
    help: false,
    p,
    s: 1,
    r: [1, 6],
    m: [],
  });
  await page.evaluate(
    async (data) =>
      new Promise((r) => {
        const x = indexedDB.open("TavlaTrainer");
        x.onsuccess = () => {
          const t = x.result.transaction("games", "readwrite");
          t.objectStore("games").put(data, "profile");
          t.oncomplete = () => r(true);
        };
      }),
    data,
  );
  await page.reload();
  await click("Reprendre la partie");
  await page.mouse.click(...xy(837, 617));
  await page.mouse.click(...xy(450, 658));
  await click("Valider le tour");
  await click("Bilan et analyse");
  await click("Rejouer cette position");
  await click("Retour à l’analyse");
  assert.equal((await state()).history[0].rating, 816);
  await menu("Analyse");
  await click("Analyse libre d’une position");
  await click("Étudier la position");
  await click("Meilleur coup");
  await page.waitForSelector("path[marker-end]");
  await page.getByText(/Capture adverse possible/).waitFor();
  await menu("Exercices");
  await click("Résoudre");
  await page.waitForSelector(".board");
  const id =
    Number((await page.locator(".arena h2").innerText()).split(" ")[1]) - 1;
  const task = library[id];
  const bounds = await page.locator(".board").boundingBox();
  for (const move of rank(task.p, 1, task.r)[0].m) {
    for (const i of [move.a, move.b]) {
      const col = i > 12 ? i - 13 : 12 - i;
      const x = i === 25 || i < 0 ? 450 : 63 + col * 66 + (col >= 6 ? 48 : 0);
      const y = i === 25 ? 143 : i < 0 ? 658 : i > 12 ? 63 : 617;
      await page.mouse.click(
        bounds.x + (x * bounds.width) / 900,
        bounds.y + (y * bounds.height) / 680,
      );
    }
  }
  await click("Vérifier");
  await page.getByText("Bravo !").waitFor();
  await click("Réessayer");
  assert.equal((await state()).attempts[0].ok, true);
  for (const name of [
    "Accueil",
    "Jouer",
    "Bots",
    "Entraînement",
    "Exercices",
    "Analyse",
    "Statistiques",
    "Paramètres",
  ]) {
    await menu(name);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      name,
    );
  }
  for (const effect of [
    "Pion",
    "Capture",
    "Dés",
    "Sortie",
    "Victoire",
    "Défaite",
  ])
    await click(effect);
  await page.getByRole("slider").press("ArrowLeft");
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.trainerPrefs).volume),
    60,
  );
  await page.getByRole("checkbox", { name: "Effets sonores" }).uncheck();
  assert.ok(
    await page
      .getByRole("button", { name: "Capture", exact: true })
      .isDisabled(),
  );
  assert.deepEqual(errors, []);
  console.log("Parcours OK");
} finally {
  await browser.close();
  server.close();
}
