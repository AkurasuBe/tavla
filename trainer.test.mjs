import { test, expect } from "vitest";
import { library } from "./library";
import { rank, lines, dice, initial, off, bar } from "./game";
import { engine, after, rolls, hits, expected } from "./engine";
import { fresh, commit, finished, stats } from "./model";
test("35 exercices avec réponse légale optimale, positions uniques et alternatives", () => {
  expect(library).toHaveLength(35);
  expect(new Set(library.map((x) => x.p.join() + ":" + x.r.join())).size).toBe(
    35,
  );
  for (const x of library) {
    for (const s of [-1, 1]) expect(off(x.p, s)).toBeGreaterThanOrEqual(0);
    const list = rank(x.p, 1, x.r);
    expect(list.length).toBeGreaterThan(1);
    expect(list[0].p.join()).toBe(x.answer);
    expect(after(x.p, 1, list[0].m)).toEqual(list[0].p);
  }
  for (let i = 0; i < 7; i++)
    expect(library.filter((x) => x.topic === i)).toHaveLength(5);
});
test("36 jets et risque de capture sur doubles longs", () => {
  expect(rolls.reduce((n, x) => n + x.weight, 0)).toBe(36);
  const p = Array(26).fill(0);
  p[1] = -1;
  p[17] = 1;
  expect(hits(p, 1)).toBe(1);
  expect(Number.isFinite(expected(p, 1))).toBe(true);
});
test("Chacun des dix bots choisit une séquence légale", () => {
  const p = initial(),
    r = dice(3, 2);
  for (let i = 0; i < 10; i++)
    expect(lines(p, 1, r).map((l) => l.m)).toContainEqual(
      engine.decision(p, 1, r, i),
    );
});
test("Match complet avec conservation du score et Mars", () => {
  let g = fresh(2, 3),
    seed = 43;
  const d = () => 1 + ((seed = (seed * 16807) % 2147483647) % 6);
  let n = 0;
  while (!finished(g) && n++ < 1000) {
    if (g.win) g = { ...fresh(2, 3), match: g.match };
    const r = dice(d(), d());
    const m = rank(g.p, g.s, r)[0].m;
    g = commit({ ...g, m, r }, 800);
  }
  expect(finished(g)).toBe(true);
  expect(g.delta).not.toBe(0);
  expect(off(g.p, g.s)).toBe(15);
});
test("Le coach et les duels locaux ne modifient jamais le niveau", () => {
  for (const bot of [-1, 2]) {
    const g = fresh(bot, 1, true);
    g.p = Array(26).fill(0);
    g.p[1] = 1;
    g.p[23] = -15;
    g.r = [1, 6];
    g.m = rank(g.p, 1, g.r)[0].m;
    const end = commit(g, 800);
    expect(end.win).toBe(2);
    expect(end.rating).toBe(800);
    expect(stats({ history: [end], legacy: [] }).trend).toEqual([800]);
  }
});
