import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  page.on("pageerror", console.error);
  page.setDefaultTimeout(4000);
  await page.goto(process.argv[2] || pathToFileURL("dist/index.html").href);
  await page.waitForSelector(".board");
  await page.screenshot({ path: "desktop.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "mobile.png" });
  await page.getByText("Nouvelle partie").click();
  await page.getByText("Deux joueurs").click();
  await page.getByText("Commencer", { exact: true }).click();
  await page.getByText("Lancer les dés").click();
  await page.getByText("Meilleur coup").click();
  await page.waitForSelector("path[marker-end]");
  const state = () => page.evaluate(() => JSON.parse(localStorage.tavla5));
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
  await page.getByText("Annuler").click();
  await page.mouse.click(...xy(x, y));
  await page.mouse.click(...xy(u, v));
  await page.waitForFunction(
    () => JSON.parse(localStorage.tavla5).g.m.length === 1,
  );
  const data = await state();
  const p = Array(26).fill(0);
  p[1] = 1;
  p[19] = -15;
  Object.assign(data.g, { mode: 0, coach: true, p, s: 1, r: [1, 6], m: [] });
  await page.evaluate((d) => (localStorage.tavla5 = JSON.stringify(d)), data);
  await page.reload();
  await page.waitForSelector(".board");
  await page.mouse.click(...xy(837, 617));
  await page.mouse.click(...xy(450, 658));
  await page.getByText("Valider le tour").click();
  await page.getByText("Analyser la partie").click();
  await page.getByText(/Conseillé ·/).click();
  await page.waitForSelector("path[marker-end]");
  if ((await state()).g.match[0] !== 2 || !(await state()).stats[0].win)
    throw Error("Mars");
  console.log("OK");
} finally {
  await browser.close();
}
