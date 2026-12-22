import { initial, rank, dice, result, features, off } from "./game.ts";
export const topics = [
  "Ouvertures",
  "Captures",
  "Blocages",
  "Défense",
  "Gestion des risques",
  "Sortie des pions",
  "Fin de partie",
];
export type Puzzle = {
  p: number[];
  r: number[];
  topic: number;
  choices: number;
  answer: string;
};
export function generate() {
  let seed = 89;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const d = () => 1 + Math.floor(random() * 6);
  const groups: Puzzle[][] = topics.map(() => []);
  for (let g = 0; g < 300 && groups.some((a) => a.length < 5); g++) {
    let p: number[] = initial();
    for (let n = 0; n < 180; n++) {
      const r = dice(d(), d());
      if (n === 0 && r.length > 2) continue;
      const list = rank(p, 1, r),
        best = list[0],
        q = best.p;
      const a = features(p, 1),
        b = features(q, 1);
      const topic =
        off(p, 1) >= 10
          ? 6
          : a.far <= 6 && !p[25] && off(q, 1) > off(p, 1)
            ? 5
            : n === 0
              ? 0
              : q[0] < p[0]
                ? 1
                : b.wall > a.wall
                  ? 2
                  : b.danger < a.danger - 2
                    ? 3
                    : list.some((l) => features(l.p, 1).danger > b.danger + 5)
                      ? 4
                      : -1;
      if (
        topic >= 0 &&
        groups[topic].length < 5 &&
        list.length >= 2 &&
        list.length < 120 &&
        best.v - list.at(-1)!.v > 1 &&
        best.m.length >= 2 &&
        !groups
          .flat()
          .some(
            (x) =>
              x.p.join() === p.join() &&
              [...x.r].sort().join() === [...r].sort().join(),
          )
      ) {
        groups[topic].push({
          p,
          r,
          topic,
          choices: list.length,
          answer: q.join(),
        });
      }
      if (result(q, 1)) break;
      p = list[Math.floor(random() * Math.min(4, list.length))].p
        .slice()
        .reverse()
        .map((v) => -v);
    }
  }
  return groups.flat().sort((a, b) => a.choices - b.choices);
}
