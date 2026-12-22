import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { rank } from "./game.ts";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(4000);
  page.on("pageerror", (e) => console.error(e.message));
  await page.addInitScript(() => {
    const original = window.setTimeout;
    window.setTimeout = (fn, ms, ...a) =>
      original(fn, ms >= 400 && ms <= 1200 ? 15 : ms, ...a);
    localStorage.setItem(
      "trainerPrefs",
      JSON.stringify({ auto: true, sound: false }),
    );
  });
  await page.goto(process.argv[2] || pathToFileURL("dist/index.html").href);
  await page.getByText("Jouer maintenant").click();
  await page.evaluate(async () => {
    const db = await new Promise((r) => {
      const x = indexedDB.open("TavlaTrainer");
      x.onsuccess = () => r(x.result);
    });
    window.state = () =>
      new Promise((r) => {
        const x = db.transaction("games").objectStore("games").get("profile");
        x.onsuccess = () => r(x.result.current);
      });
  });
  let end;
  for (let n = 0; n < 250; n++) {
    await page.waitForFunction(async () => {
      const g = await window.state();
      return (
        g &&
        (g.win ||
          (g.s === 1 &&
            document
              .querySelector(".primary")
              ?.textContent.includes("Lancer les dés")))
      );
    });
    const g = await page.evaluate(() => window.state());
    if (g.win) {
      end = g;
      break;
    }
    await page.locator(".primary").evaluate((x) => x.click());
    await page.waitForFunction(async (id) => {
      const g = await window.state();
      return (
        g.log.length > id ||
        (g.r.length && g.s === 1 && !document.querySelector(".roll"))
      );
    }, g.log.length);
    const t = await page.evaluate(() => window.state());
    if (t.log.length !== g.log.length || t.s < 0) continue;
    for (const move of rank(t.p, 1, t.r)[0].m) {
      for (const i of [move.a, move.b]) {
        await page.evaluate((i) => {
          const svg = document.querySelector(".board svg");
          const col = i > 12 ? i - 13 : 12 - i;
          const x =
            i === 25 || i < 0 ? 450 : 63 + col * 66 + (col >= 6 ? 48 : 0);
          const y = i === 25 ? 143 : i < 0 ? 658 : i > 12 ? 63 : 617;
          const pt = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM());
          svg.dispatchEvent(
            new PointerEvent("pointerdown", {
              bubbles: true,
              clientX: pt.x,
              clientY: pt.y,
              pointerId: 1,
            }),
          );
          svg.dispatchEvent(
            new PointerEvent("pointerup", {
              bubbles: true,
              clientX: pt.x,
              clientY: pt.y,
              pointerId: 1,
            }),
          );
        }, i);
      }
    }
    await page.waitForFunction(
      async (id) => (await window.state()).log.length > id,
      g.log.length,
    );
  }
  assert.ok(end);
  await page.getByText("Bilan et analyse").click();
  console.log(
    "Manche terminée :",
    end.log.length,
    "tours, score",
    end.match,
    "niveau",
    end.rating,
  );
} finally {
  await browser.close();
}
