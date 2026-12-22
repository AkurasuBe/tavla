import {
  dice,
  lines,
  rank,
  features,
  result,
  bar,
  score,
  type Move,
} from "./game.ts";
export const bots = [
  ["Mehmet", "Imprévisible", "Je joue au feeling. Prêt à tenter ta chance ?"],
  ["Elif", "Prudente", "Je préfère garder mes pions à couvert."],
  ["Ahmet", "Offensif", "Un pion seul ? Je saute sur l’occasion."],
  ["Zeynep", "Équilibrée", "Un peu de patience, un peu d’audace."],
  ["Kemal", "Bâtisseur", "Essaie de franchir mon barrage."],
  ["Ayşe", "Stratège", "Une bonne ancre peut tout changer."],
  ["Burak", "Calculateur", "Je compte les jets qui peuvent te menacer."],
  ["Murat", "Polyvalent", "Je sais quand passer de la défense à la course."],
  ["Osman", "Maître", "Je prépare déjà la réponse à ton prochain jet."],
  ["Sultan", "Défi ultime", "Je vais étudier tes meilleures répliques."],
];
export const level = (i: number) => 400 + 200 * i;
export const rolls = Array.from({ length: 6 }, (_, i) =>
  Array.from({ length: i + 1 }, (_, j) => ({
    r: dice(i + 1, j + 1),
    weight: i === j ? 1 : 2,
  })),
).flat();
export function hits(p: number[], s: number) {
  if (result(p, s) || !p.some((n) => n === s)) return 0;
  return rolls.reduce(
    (n, { r, weight }) =>
      n + (lines(p, -s, r).some((l) => l.p[bar(s)] !== p[bar(s)]) ? weight : 0),
    0,
  );
}
// Compare complete turns, then minimise over legal replies at each chance node.
export function expected(p: number[], s: number) {
  if (result(p, s)) return score(p, s);
  let sum = 0;
  for (const { r, weight } of rolls) {
    let min = Infinity;
    const seen = new Set<string>();
    for (const l of lines(p, -s, r)) {
      const key = l.p.join();
      if (seen.has(key)) continue;
      seen.add(key);
      min = Math.min(min, score(l.p, s));
    }
    sum += weight * min;
  }
  return sum / 36;
}
export interface Engine {
  decision(p: number[], s: number, r: number[], bot: number): Move[];
}
export const engine: Engine = {
  decision(p, s, r, bot) {
    const list = rank(p, s, r);
    if (list.length === 1 || result(list[0].p, s)) return list[0].m;
    const random = [1, 0.5, 0.38, 0.26, 0.17, 0.1, 0.06, 0.035, 0.01, 0][bot];
    if (Math.random() < random)
      return list[
        Math.floor(Math.random() * Math.ceil((list.length * (10 - bot)) / 10))
      ].m;
    const until =
      performance.now() + [0, 0, 0, 0, 0, 0, 140, 300, 600, 1200][bot];
    let best = list[0],
      value = -Infinity;
    for (const [index, l] of list
      .slice(0, [1, 24, 24, 24, 24, 48, 6, 3, 6, 12][bot])
      .entries()) {
      if (index >= 2 && bot >= 6 && performance.now() > until) break;
      const a = features(l.p, s);
      let v = l.v;
      if (bot === 1) v -= a.danger * 1.6;
      if (bot === 2) v += Math.abs(l.p[bar(-s)]) * 17;
      if (bot === 4) v += a.wall * 3 + a.blocks * 2;
      if (bot === 5) v += a.anchors * 2 + a.home * 2;
      if (bot === 6) v -= hits(l.p, s) * 0.37;
      if (bot >= 7) {
        const w = [0.45, 0.72, 1][bot - 7];
        v = v * (1 - w) + expected(l.p, s) * w;
      }
      if (v > value) {
        best = l;
        value = v;
      }
    }
    return best.m;
  },
};
export const labels = [
  "Excellent",
  "Très bon",
  "Bon",
  "Imprécision",
  "Erreur",
  "Grosse erreur",
];
export function grade(loss: number) {
  return [0.01, 2, 5, 9, 16].filter((n) => loss >= n).length;
}
export const after = (p: number[], s: number, m: Move[]) =>
  m.reduce((q, x) => play(q, s, x), p);
import { play } from "./game.ts";
