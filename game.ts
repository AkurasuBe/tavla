export type Move = { a: number; b: number; d: number };
export type Line = { p: number[]; m: Move[] };
export function initial() {
  const p = Array(26).fill(0);
  for (const [a, n] of [
    [24, 2],
    [13, 5],
    [8, 3],
    [6, 5],
  ]) {
    p[a] = n;
    p[25 - a] = -n;
  }
  return p;
}
export const point = (i: number, s: number) => (s === 1 ? i : 25 - i);
export const bar = (s: number) => point(25, s);
export const off = (p: number[], s: number) =>
  15 - p.reduce((n, x) => n + Math.max(0, x * s), 0);
export const pips = (p: number[], s: number) =>
  p.reduce((n, x, i) => n + Math.max(0, x * s) * point(i, s), 0);
export const result = (p: number[], s: number) =>
  off(p, s) === 15 ? (off(p, -s) ? 1 : 2) : 0;
export function die() {
  const a = new Uint8Array(1);
  do {
    crypto.getRandomValues(a);
  } while (a[0] >= 252);
  return (a[0] % 6) + 1;
}
export const dice = (a = die(), b = die()) => (a === b ? [a, a, a, a] : [a, b]);
export function play(p: number[], s: number, { a, b }: Move) {
  const q = p.slice();
  q[a] -= s;
  if (b > 0) {
    if (q[b] === -s) {
      q[bar(-s)] -= s;
      q[b] = 0;
    }
    q[b] += s;
  }
  return q;
}
export function lines(p: number[], s: number, r: number[]): Line[] {
  const out: Line[] = [];
  function visit(q: number[], rest: number[], m: Move[]) {
    let far = 25,
      found = false;
    while (far && q[point(far, s)] * s <= 0) far--;
    for (const d of new Set(rest)) {
      const next = rest.slice();
      next.splice(next.indexOf(d), 1);
      for (let i = far; i >= (far === 25 ? 25 : 1); i--) {
        const a = point(i, s),
          b = i > d ? point(i - d, s) : -1;
        if (
          q[a] * s <= 0 ||
          (b < 0 ? far > 6 || (i < d && i !== far) : q[b] * s < -1)
        )
          continue;
        found = true;
        const move = { a, b, d };
        visit(play(q, s, move), next, [...m, move]);
      }
    }
    if (!found) out.push({ p: q, m });
  }
  visit(p, r, []);
  const max = out.reduce((v, l) => Math.max(v, l.m.length), 0);
  const high = max === 1 ? Math.max(...out.map((l) => l.m[0].d)) : 0;
  return out.filter((l) => l.m.length === max && (!high || l.m[0].d === high));
}
// Probability of a direct hit or a two-die hit through an open intermediate point.
export function risk(p: number[], s: number, i: number) {
  let mask = 0n;
  for (let d = 1; d <= 12; d++) {
    const a = i - s * d;
    if (a < 0 || a > 25 || p[a] * s >= 0 || (p[bar(-s)] && a !== bar(-s)))
      continue;
    for (let x = 1; x <= 6; x++)
      for (let y = x; y <= 6; y++) {
        if (
          x === d ||
          y === d ||
          (x + y === d && (p[a + s * x] * s < 2 || p[a + s * y] * s < 2))
        )
          mask |= 1n << BigInt(6 * x + y);
      }
  }
  let count = 0;
  for (let x = 1; x <= 6; x++)
    for (let y = x; y <= 6; y++)
      if (mask & (1n << BigInt(6 * x + y))) count += x === y ? 1 : 2;
  return count / 36;
}
export function features(p: number[], s: number) {
  let anchors = 0,
    blocks = 0,
    run = 0,
    wall = 0,
    home = 0,
    danger = 0,
    worst = 0,
    spot = 0,
    waste = 0,
    far = 0;
  for (let i = 1; i <= 24; i++) {
    const n = p[point(i, s)] * s;
    if (n > 0) far = i;
    if (n >= 2) {
      blocks++;
      if (i >= 19) anchors++;
      if (i <= 6) home++;
      wall += run++;
      waste += Math.max(0, n - 3);
    } else run = 0;
    if (n === 1) {
      const prob = risk(p, s, point(i, s));
      danger += prob * (29 - i);
      if (prob > worst) {
        worst = prob;
        spot = i;
      }
    }
  }
  return { anchors, blocks, home, wall, danger, worst, spot, waste, far };
}
export function score(p: number[], s: number) {
  const win = result(p, s);
  if (win) return 10000 * win;
  if (result(p, -s)) return -10000 * result(p, -s);
  const a = features(p, s),
    b = features(p, -s);
  const lead = pips(p, -s) - pips(p, s);
  if (!p[0] && !p[25] && a.far + b.far < 25)
    return lead + off(p, s) * 3 - a.waste * 0.65 - a.far * 0.6;
  return (
    lead +
    3 * (a.anchors - b.anchors) +
    4 * (a.blocks - b.blocks) +
    2 * (a.wall - b.wall) +
    2 * (a.home - b.home) +
    p[bar(-s)] * -s * (6 + a.home * 2) -
    a.danger * 1.35 +
    b.danger * 0.35 -
    a.waste * 1.4
  );
}
export function rank(p: number[], s: number, r: number[]) {
  const unique = new Map<string, Line>();
  for (const l of lines(p, s, r)) unique.set(l.p.join(), l);
  return [...unique.values()]
    .map((l) => ({ ...l, v: score(l.p, s) }))
    .sort((a, b) => b.v - a.v);
}
export function choose(p: number[], s: number, r: number[], level: number) {
  const list = rank(p, s, r);
  if (level < 3) {
    const pool = list.filter((l) => list[0].v - l.v <= [1000, 11, 4][level]);
    return pool[
      Math.floor(
        Math.random() * Math.min(pool.length, [pool.length, 5, 2][level]),
      )
    ];
  }
  return list[0];
}
export const notation = (m: Move[], s: number) =>
  m
    .map(
      ({ a, b }) =>
        (a === bar(s) ? "Barre" : point(a, s)) +
        "/" +
        (b < 0 ? "S" : point(b, s)),
    )
    .join("  ") || "Passe";
export function reason(p: number[], q: number[], s: number) {
  const a = features(p, s),
    b = features(q, s);
  if (result(q, s))
    return result(q, s) === 2
      ? "Cette sortie remporte un Mars, soit deux points."
      : "Cette sortie remporte la manche.";
  if (q[bar(-s)] !== p[bar(-s)])
    return "La capture oblige l’adversaire à rentrer avant de poursuivre sa course.";
  if (b.danger < a.danger - 0.1)
    return a.spot
      ? "Ce jeu réduit le risque de capture, notamment sur la flèche " +
          a.spot +
          "."
      : "Ce jeu protège vos pions.";
  if (off(q, s) > off(p, s))
    return (
      "Ce jeu sort " +
      (off(q, s) - off(p, s)) +
      " pion(s) et rapproche de la victoire."
    );
  if (b.blocks > a.blocks || b.wall > a.wall)
    return "Ce jeu renforce le barrage et limite les passages adverses.";
  return (
    "Avance de " +
    (pips(p, s) - pips(q, s)) +
    " pips. " +
    (b.worst
      ? "Risque estimé sur la flèche " +
        b.spot +
        " sur " +
        Math.round(b.worst * 36) +
        " jets sur 36."
      : "Aucune prise directe détectée.")
  );
}
export function feedback(q: number[], best: number[], s: number) {
  if (score(best, s) - score(q, s) < 0.01)
    return "Votre jeu fait partie des meilleurs choix estimés.";
  const a = features(q, s),
    b = features(best, s);
  if (Math.abs(best[bar(-s)]) > Math.abs(q[bar(-s)]))
    return "Capture manquée. ";
  if (a.danger > b.danger + 0.4)
    return (
      "Risque évitable sur la flèche " +
      a.spot +
      " (" +
      Math.round(a.worst * 36) +
      "/36 jets estimés). "
    );
  if (b.blocks > a.blocks || b.wall > a.wall)
    return "Un barrage plus solide était possible. ";
  return "Un meilleur jeu était disponible. ";
}
