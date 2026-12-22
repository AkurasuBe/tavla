import { test } from "vitest";
import assert from "node:assert/strict";
import {
  initial,
  lines,
  result,
  pips,
  off,
  choose,
  dice,
  risk,
} from "./game.ts";
const board = (o) => Object.assign(Array(26).fill(0), o);
test("Position classique", () => {
  for (const s of [-1, 1]) {
    assert.equal(pips(initial(), s), 167);
    assert.equal(off(initial(), s), 0);
  }
});
test("Double et blocage", () => {
  assert.ok(lines(initial(), 1, dice(3, 3)).every((l) => l.m.length === 4));
  assert.deepEqual(
    lines(board({ 25: 1, 24: -2, 23: -2, 7: 4 }), 1, [1, 2])[0].m,
    [],
  );
});
test("Capture et rentrée prioritaire", () => {
  const l = lines(board({ 25: 1, 24: -1, 2: 2 }), 1, [1])[0];
  assert.equal(l.p[0], -1);
  assert.equal(l.p[24], 1);
  assert.equal(lines(l.p, -1, [3])[0].p[3], -1);
});
test("Deux dés obligatoires puis priorité au plus grand", () => {
  const q = board({ 6: 1, 5: -2 });
  assert.deepEqual(
    lines(q, 1, [1, 2]).map((l) => l.m.map((x) => x.d)),
    [[2, 1]],
  );
  assert.equal(lines(board({ 1: 1 }), 1, [1, 6])[0].m[0].d, 6);
  assert.equal(lines(board({ 4: 1, 1: 1, 2: -2 }), 1, [1, 3])[0].m.length, 2);
});
test("Sortie exacte et dépassement", () => {
  assert.equal(lines(board({ 7: 1, 4: 1 }), 1, [4])[0].m[0].a, 7);
  assert.deepEqual(
    lines(board({ 5: 1, 4: 1 }), 1, [6]).map((l) => l.m[0].a),
    [5],
  );
  assert.ok(lines(board({ 5: 1, 4: 1 }), 1, [4]).some((l) => l.m[0].b === -1));
});
test("Mars, simple et risque", () => {
  assert.equal(result(board({ 2: -15 }), 1), 2);
  assert.equal(result(board({ 3: 14 }), -1), 1);
  assert.equal(risk(board({ 1: -1, 2: 1 }), 1, 2), 11 / 36);
});
test("Parties déterministes complètes au niveau expert", () => {
  let seed = 5;
  const d = () => 1 + ((seed = (seed * 16807) % 2147483647) % 6);
  for (let k = 0; k < 8; k++) {
    let p = initial(),
      s = 1,
      n = 0;
    while (!result(p, -s) && n++ < 500) {
      const r = dice(d(), d()),
        l = choose(p, s, r, 3);
      assert.ok(off(l.p, s) >= off(p, s));
      assert.equal(off(l.p, -s), off(p, -s));
      p = l.p;
      s = -s;
    }
    assert.equal(off(p, -s), 15);
  }
});
