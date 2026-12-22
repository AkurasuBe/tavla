import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
mkdirSync("public", { recursive: true });
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage();
for (const n of [192, 512]) {
  await p.setViewportSize({ width: n, height: n });
  await p.setContent(
    '<body style="margin:0;background:#133e32"><svg viewBox="0 0 100 100"><g transform="rotate(-12 50 50)"><rect x="17" y="17" width="66" height="66" rx="14" fill="#39e0a4"/>' +
      [
        [32, 32],
        [32, 68],
        [50, 50],
        [68, 32],
        [68, 68],
      ]
        .map(
          ([x, y]) =>
            '<circle cx="' + x + '" cy="' + y + '" r="6" fill="#10392b"/>',
        )
        .join("") +
      "</g></svg>",
  );
  await p.screenshot({ path: "public/icon-" + n + ".png" });
}
await b.close();
