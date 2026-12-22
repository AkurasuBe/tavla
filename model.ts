import { openDB } from "idb";
import {
  initial,
  rank,
  score,
  reason,
  feedback,
  result,
  type Move,
} from "./game.ts";
import { level, after } from "./engine.ts";
export type Turn = {
  p: number[];
  s: number;
  r: number[];
  m: Move[];
  best: Move[];
  tip: string;
  loss: number;
  choice: boolean;
  edge: number;
};
export const fresh = (bot = 3, target = 1, coach = false) => ({
  bot,
  target,
  coach,
  help: coach,
  match: [0, 0],
  p: initial() as number[],
  s: 1,
  r: [] as number[],
  m: [] as Move[],
  log: [] as Turn[],
  win: 0,
  seconds: 0,
  date: "",
  rating: 0,
  delta: 0,
});
export type Game = ReturnType<typeof fresh>;
export const finished = (g: Game) => Math.max(...g.match) >= g.target;
export const decisions = (g: Game) =>
  g.log.filter((t) => t.choice && (g.bot < 0 || t.s === 1));
export const ladder = (v: number) =>
  ["Débutant", "Amateur", "Confirmé", "Avancé", "Expert", "Maître"][
    [600, 900, 1200, 1600, 2000].filter((x) => v >= x).length
  ];
export function evaluate(g: Game): Turn {
  const { p, s, r, m } = g,
    q = after(p, s, m),
    options = rank(p, s, r),
    b = options[0];
  const edge = (score(q, 1) - score(q, -1)) / 2;
  return {
    p,
    s,
    r,
    m,
    best: b.m,
    loss: Math.max(0, b.v - score(q, s)),
    choice: options.length > 1,
    edge: Math.round(100 * Math.tanh(edge / 65)),
    tip: feedback(q, b.p, s) + " " + reason(p, b.p, s),
  };
}
export function commit(g: Game, rating: number): Game {
  const t = evaluate(g),
    p = after(t.p, t.s, t.m),
    win = result(p, t.s),
    match = g.match.slice();
  match[t.s === 1 ? 0 : 1] += win;
  const q = {
    ...g,
    log: [...g.log, t],
    p,
    s: win ? t.s : -t.s,
    r: [],
    m: [],
    match,
    win,
    date: new Date().toLocaleDateString("fr-FR"),
    rating,
  };
  if (win && finished(q) && !g.help && g.bot >= 0) {
    const expected = 1 / (1 + 10 ** ((level(g.bot) - rating) / 400));
    q.delta = Math.round(32 * ((t.s === 1 ? 1 : 0) - expected));
    q.rating = Math.max(0, rating + q.delta);
  }
  return q;
}
export type Attempt = { id: number; ok: boolean; day: string; points: number };
export type Profile = {
  current: Game | null;
  history: Game[];
  attempts: Attempt[];
  legacy: { win: boolean; date: string }[];
};
export const defaults = {
  sound: true,
  volume: 65,
  speed: 1,
  auto: false,
  target: 1,
};
export function preferences() {
  try {
    return {
      ...defaults,
      ...JSON.parse(localStorage.getItem("trainerPrefs") || "{}"),
    } as typeof defaults;
  } catch {
    return defaults;
  }
}
const database = () =>
  openDB("TavlaTrainer", 1, {
    upgrade(db) {
      db.createObjectStore("games");
    },
  });
let db: ReturnType<typeof database>;
export async function restore(): Promise<Profile> {
  db = database();
  const saved = await (await db).get("games", "profile");
  if (saved) return saved;
  return migrate();
}
export function migrate(): Profile {
  const data: Profile = {
    current: null,
    history: [],
    attempts: [],
    legacy: [],
  };
  try {
    const old = JSON.parse(localStorage.getItem("tavla5") || "null");
    if (old?.stats) data.legacy = old.stats;
    const g = old?.g;
    if (g && !g.win && (g.log.length || g.r.length)) {
      const current = {
        ...fresh(g.mode === 2 ? -1 : [0, 3, 6, 8][g.level], 1, g.coach),
        p: g.p,
        m: g.m,
        r: g.r,
        s: g.s,
        help: true,
      };
      current.log = g.log.map((t: Turn) => evaluate({ ...current, ...t }));
      data.current = current;
    }
  } catch {}
  return data;
}
export async function persist(profile: Profile) {
  await (await db).put("games", profile, "profile");
}
export const today = () => new Date().toLocaleDateString("sv-SE");
export function stats(data: Profile) {
  const games = data.history.filter((x) => x.bot >= 0);
  const matches = games.filter(finished);
  const rated = matches.filter((g) => !g.help);
  const trend = [
    800,
    ...rated
      .slice()
      .reverse()
      .map((g) => g.rating),
  ];
  const outcomes = [
    ...games.map((g) => g.s === 1),
    ...data.legacy.map((x) => x.win),
  ];
  const wins = outcomes.filter(Boolean).length;
  let run = 0,
    record = 0;
  for (const x of outcomes) {
    run = x ? run + 1 : 0;
    record = Math.max(record, run);
  }
  return {
    games,
    matches,
    rated,
    trend,
    rating: trend.at(-1)!,
    total: outcomes.length,
    wins,
    record,
    rate: outcomes.length
      ? Math.round((100 * wins) / outcomes.length) + " %"
      : "—",
    streak: outcomes.includes(false) ? outcomes.indexOf(false) : wins,
  };
}
