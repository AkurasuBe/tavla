import { test, expect } from "vitest";
import { renderEffect } from "./audio.ts";
test("Effets courts, non silencieux et sans saturation aux trois vitesses", () => {
  for (const id of ["move", "capture", "off", "dice", "win", "end"])
    for (const speed of [0.65, 1, 1.6]) {
      const samples = renderEffect(id, 48000, speed);
      const peak = samples.reduce((n, x) => Math.max(n, Math.abs(x)), 0);
      expect(peak).toBeGreaterThan(0.05);
      expect(peak).toBeLessThan(0.8);
      expect(Math.abs(samples.at(-1))).toBeLessThan(0.002);
    }
});
