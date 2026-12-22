import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Bot,
  UserRound,
  ChartNoAxesColumn,
  Plus,
  Volume2,
  VolumeX,
  ArrowDownUp,
  Dices,
  Undo2,
  Check,
  Lightbulb,
  GraduationCap,
  History,
  X,
  ChevronLeft,
  ChevronRight,
  Settings2,
  Trophy,
  Route,
} from "lucide-react";
import { Board, Die } from "./Board.tsx";
import {
  initial,
  dice,
  lines,
  rank,
  choose,
  notation,
  feedback,
  reason,
  play,
  result,
  score,
  pips,
  bar,
  type Move,
} from "./game.ts";
import "./style.css";

const modes = ["Entraînement", "Ordinateur", "Deux joueurs"],
  levels = ["Débutant", "Intermédiaire", "Avancé", "Expert"];
type Turn = {
  p: number[];
  s: number;
  r: number[];
  m: Move[];
  best: Move[];
  loss: number;
  tip: string;
};
const fresh = (mode = 0, level = 1, match = [0, 0]) => ({
  mode,
  level,
  match,
  p: initial() as number[],
  s: 1,
  r: [] as number[],
  m: [] as Move[],
  log: [] as Turn[],
  win: 0,
  coach: mode === 0,
});
type Game = ReturnType<typeof fresh>;
type Data = {
  g: Game;
  sound: boolean;
  stats: { level: number; win: boolean; date: string }[];
};
function restore(): Data {
  try {
    const x = localStorage.getItem("tavla5");
    if (x) return JSON.parse(x);
  } catch {}
  return { g: fresh(), sound: true, stats: [] };
}
let ctx: AudioContext;
function rollSound(audio: AudioContext) {
  const rate = audio.sampleRate;
  const buffer = audio.createBuffer(2, Math.ceil(rate * 0.8), rate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  // The two landing sequences follow the bounce keyframes in style.css.
  for (const [duration, pan] of [[0.59, -0.22], [0.655, 0.22]]) {
    for (const [phase, force] of [[0.07, 0.24], [0.48, 1], [0.83, 0.54], [1, 0.23]]) {
      const start = Math.round((phase * duration + Math.random() * 0.008) * rate);
      const pitch = 0.93 + Math.random() * 0.14;
      const gain = force * (0.85 + Math.random() * 0.15);
      let noise = 0;
      for (let i = 0; i < rate * 0.11; i++) {
        const t = i / rate;
        const angle = 2 * Math.PI * t;
        noise += 0.42 * (Math.random() * 2 - 1 - noise);
        const click = (0.47 * noise + 0.13 * Math.sin(angle * 2180 * pitch)) *
          Math.exp(-t * 440);
        const wood = 0.14 * Math.sin(angle * 243) * Math.exp(-t * 65)
          + 0.19 * Math.sin(angle * 468 * pitch) * Math.exp(-t * 103)
          + 0.12 * Math.sin(angle * 827 * pitch) * Math.exp(-t * 167);
        const sample = gain * (click + wood) * Math.min(1, t * 4600);
        left[start + i] += sample * (1 - pan);
        right[start + i] += sample * (1 + pan);
      }
    }
  }
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.connect(audio.destination);
  source.start();
}
function sound(roll = false) {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    if (roll) return rollSound(ctx);
    for (const dt of [0, 0.045]) {
      const b = ctx.createBuffer(
          1,
          Math.floor(ctx.sampleRate * 0.09),
          ctx.sampleRate,
        ),
        a = b.getChannelData(0);
      const f = 540;
      for (let i = 0; i < a.length; i++) {
        const t = i / b.sampleRate;
        a[i] =
          (0.35 * (Math.random() - 0.5) +
            0.28 * Math.sin(6.28 * f * t) +
            0.18 * Math.sin(10 * f * t)) *
          Math.exp(-t * 74);
      }
      const src = ctx.createBufferSource();
      src.buffer = b;
      src.connect(ctx.destination);
      src.start(ctx.currentTime + dt);
    }
  } catch {}
}
const after = (p: number[], s: number, m: Move[]) =>
  m.reduce((q, x) => play(q, s, x), p);
const remaining = (r: number[], m: Move[]) => {
  const a = r.slice();
  for (const x of m) a.splice(a.indexOf(x.d), 1);
  return a;
};
function App() {
  const [data, save] = useState(restore),
    { g, stats } = data;
  const [modal, open] = useState(""),
    [mode, setMode] = useState(g.mode),
    [level, setLevel] = useState(g.level);
  const [flip, rotate] = useState(false),
    [sel, select] = useState<number | null>(null),
    [hint, show] = useState(false),
    [rolling, spin] = useState(false);
  const [review, seek] = useState(-1),
    [compare, swap] = useState(false),
    [error, warn] = useState(false);
  const reviewing = review >= 0,
    t = reviewing ? g.log[review] : null;
  const { s, r, m } = t ?? g,
    base = t?.p ?? g.p;
  const p = after(base, s, reviewing ? [] : m),
    left = reviewing ? r : remaining(r, m);
  const local = g.mode === 2,
    auto = !local && s < 0 && !reviewing && !g.win;
  const active = !auto && !rolling && !g.win && !reviewing && !modal;
  const legal =
    active && left.length
      ? lines(p, s, left).flatMap((l) => l.m.slice(0, 1))
      : [];
  const best = hint && legal.length ? rank(p, s, left)[0] : null;
  const arrows = t ? (compare ? t.best : t.m) : (best?.m ?? []);
  const opp = local ? "Joueur 2" : "Ordinateur",
    me = local ? "Joueur 1" : "Vous";
  const name = (v: number) => (v === 1 ? me : opp);
  const last = g.log.at(-1),
    done = !!r.length && !legal.length && !auto && !rolling;
  const proposed = done && g.coach && active ? rank(base, s, r)[0] : null;
  const tip = t
    ? t.tip
    : best
      ? notation(best.m, s) + " · " + reason(p, best.p, s)
      : auto
        ? "Observation du jeu adverse…"
        : rolling
          ? "Lancer en cours…"
          : !r.length
            ? "Lancez les dés pour commencer votre tour."
            : !m.length && done
              ? "Aucun déplacement possible. Validez pour passer."
              : proposed
                ? feedback(p, proposed.p, s) +
                  (proposed.v > score(p, s) + 0.01
                    ? " Essayez " +
                      notation(proposed.m, s) +
                      ". " +
                      reason(base, proposed.p, s)
                    : "")
                : p[bar(s)]
                  ? "Rentrez d’abord vos pions depuis la barre."
                  : sel !== null
                    ? "Choisissez une destination verte. Le cercle central en bordure sert à sortir."
                    : "Sélectionnez un pion ou demandez le meilleur coup.";
  function update(ch: Partial<Game>) {
    save((d) => ({ ...d, g: { ...d.g, ...ch } }));
    select(null);
    show(false);
  }
  useEffect(() => {
    try {
      localStorage.setItem("tavla5", JSON.stringify(data));
    } catch {
      warn(true);
    }
  }, [data]);
  function roll() {
    if (data.sound) sound(true);
    spin(true);
    // Opening contest, one die each. The winner plays the two distinct dice.
    let r = dice();
    if (!g.log.length) while (r.length === 4) r = dice();
    update({ r, s: g.log.length ? s : r[0] > r[1] ? 1 : -1 });
    setTimeout(() => spin(false), 670);
  }
  function commit() {
    const b = rank(base, s, r)[0],
      win = result(p, s);
    const loss = Math.max(0, b.v - score(p, s));
    const turn = {
      p: base,
      s,
      r,
      m,
      best: b.m,
      loss,
      tip: feedback(p, b.p, s) + " " + reason(base, b.p, s),
    };
    const match = g.match.slice();
    match[s === 1 ? 0 : 1] += win;
    const next = {
      ...g,
      match,
      p,
      log: [...g.log, turn],
      win,
      s: win ? s : -s,
      r: [],
      m: [],
    };
    const record = {
      level: g.level,
      date: new Date().toLocaleDateString("fr-FR"),
      win: s === 1,
    };
    save({
      ...data,
      g: next,
      stats: win && !local ? [record, ...stats] : stats,
    });
    select(null);
    show(false);
  }
  useEffect(() => {
    if (!auto || rolling || modal) return;
    const id = setTimeout(
      () => {
        if (!r.length) return roll();
        const move = choose(p, s, left, g.level).m[0];
        if (!move) return commit();
        if (data.sound) sound();
        update({ m: [...m, move] });
      },
      r.length ? 550 : 760,
    );
    return () => clearTimeout(id);
  }, [data, rolling, modal, review]);
  function click(i: number) {
    if (!active) return;
    const mv = legal.find((x) => x.a === sel && x.b === i);
    if (mv) {
      if (data.sound) sound();
      update({ m: [...m, mv] });
    } else select(legal.some((x) => x.a === i) ? i : null);
  }
  function start(next = false) {
    update(
      next
        ? { ...fresh(g.mode, g.level, g.match), coach: g.coach }
        : fresh(mode, level),
    );
    seek(-1);
    open("");
    spin(false);
  }
  function newGame() {
    setMode(g.mode);
    setLevel(g.level);
    open("Nouvelle partie");
  }
  function player(v: number) {
    const turn = s === v;
    return (
      <div className="player flex items-center gap-3">
        <span className={"avatar " + (turn ? "current" : "")}>
          {v < 0 && !local ? <Bot /> : <UserRound />}
        </span>
        <b>{name(v)}</b>
        <span className={"stone " + (v > 0 ? "ivory" : "")} />
        {v < 0 && !local && <small>{levels[g.level]}</small>}
        {turn && (
          <span className="tag">
            {reviewing
              ? "Au trait"
              : g.win
                ? "Victoire"
                : auto
                  ? "En jeu"
                  : local
                    ? "À jouer"
                    : "À vous"}
          </span>
        )}
        <span className="ml-auto flex items-center gap-2 muted">
          <Route size={16} /> <strong>{pips(p, v)}</strong> pips
        </span>
      </div>
    );
  }
  function history(all = false) {
    return (
      <>
        <h3>
          <History />
          Historique des coups
        </h3>
        {all && <p>Chaque joueur avance de 24 vers 1. S indique une sortie.</p>}
        {!last ? (
          <p className="empty">Aucun coup joué</p>
        ) : (
          <div className="moves">
            {g.log.slice(all ? 0 : -3).map((l, k) => {
              const j = all ? k : g.log.length - Math.min(3, g.log.length) + k;
              return (
                <button
                  key={j}
                  className={j === review ? "chosen" : ""}
                  disabled={!g.win}
                  onClick={() => {
                    seek(j);
                    swap(false);
                  }}
                >
                  <small>{j + 1}.</small>
                  <span className={"stone " + (l.s > 0 ? "ivory" : "")} />
                  <strong>{l.r.slice(0, 2).join("·")}</strong>
                  {notation(l.m, l.s)}
                </button>
              );
            })}
          </div>
        )}
        {!all && last && (
          <button className="link" onClick={() => open("Historique")}>
            Voir tout
          </button>
        )}
      </>
    );
  }
  const wins = stats.filter((x) => x.win).length;
  const mistakes = g.log
    .map((l, i) => ({ ...l, i }))
    .filter((l) => (local || l.s === 1) && l.loss > 0.01)
    .sort((a, b) => b.loss - a.loss)
    .slice(0, 4);
  return (
    <>
      <header>
        <nav className="flex items-center gap-3">
          <div className="logo">
            <Dices size={30} />
          </div>
          <strong className="brand">Tavla</strong>
          <button
            className="ml-auto stats"
            onClick={() => open("Statistiques")}
          >
            <ChartNoAxesColumn /> <span>Statistiques</span>
          </button>
          <button className="new" onClick={newGame}>
            <Plus />
            Nouvelle partie
          </button>
        </nav>
      </header>
      <main>
        <section>
          {player(flip ? 1 : -1)}
          <Board
            {...{ p, s, flip, sel, legal, rolling, left, click }}
            moves={reviewing ? [] : m}
            hint={arrows}
            roll={r}
          />
          {player(flip ? -1 : 1)}
        </section>
        <aside>
          <div className="pad">
            <div className="flex items-center gap-2">
              <h2>{reviewing ? "Analyse" : modes[g.mode]}</h2>
              <button
                className="icon ml-auto"
                title="Retourner le plateau"
                onClick={() => rotate(!flip)}
              >
                <ArrowDownUp />
              </button>
              <button
                className="icon"
                title={data.sound ? "Couper le son" : "Activer le son"}
                onClick={() => save({ ...data, sound: !data.sound })}
              >
                {data.sound ? <Volume2 /> : <VolumeX />}
              </button>
            </div>
            <div className="score flex items-center justify-between">
              <span>
                <i className="stone ivory" />
                <span className="detail">
                  {me}
                  <small>{pips(p, 1)} pips</small>
                </span>
              </span>
              <b>
                {g.match[0]} <em>–</em> {g.match[1]}
              </b>
              <span>
                <span className="detail right">
                  {opp}
                  <small>
                    {local ? "" : levels[g.level] + " · "}
                    {pips(p, -1)} pips
                  </small>
                </span>
                <i className="stone" />
              </span>
            </div>
            {t ? (
              <>
                <div className="flex justify-between items-center">
                  <button onClick={() => seek(review - 1)} disabled={!review}>
                    <ChevronLeft />
                  </button>
                  Tour {review + 1} / {g.log.length} · {r.slice(0, 2).join("·")}
                  <button
                    disabled={review === g.log.length - 1}
                    onClick={() => seek(review + 1)}
                  >
                    <ChevronRight />
                  </button>
                </div>
                <button
                  className={"wide " + (!compare ? "chosen" : "")}
                  onClick={() => swap(false)}
                >
                  Joué · {notation(t.m, s)}
                </button>
                <button
                  className={"wide " + (compare ? "chosen" : "")}
                  onClick={() => swap(true)}
                >
                  Conseillé · {notation(t.best, s)}
                </button>
                <p>{tip}</p>
                <button className="wide" onClick={() => seek(-1)}>
                  Retour au résultat
                </button>
              </>
            ) : g.win ? (
              <>
                <h3>
                  <Trophy />
                  {s === 1 && !local ? "Vous gagnez" : name(s)} ·{" "}
                  {g.win === 2 ? "Mars +2" : "Victoire +1"}
                </h3>
                <button
                  className="primary wide"
                  onClick={() => {
                    seek(0);
                    swap(false);
                  }}
                >
                  Analyser la partie
                </button>
                <button className="wide" onClick={() => start(true)}>
                  Manche suivante
                </button>
                <h3>Principales erreurs</h3>
                {mistakes.length ? (
                  mistakes.map((l) => (
                    <button
                      key={l.i}
                      className="wide"
                      onClick={() => {
                        seek(l.i);
                        swap(true);
                      }}
                    >
                      Tour {l.i + 1} · {notation(l.m, l.s)}
                    </button>
                  ))
                ) : (
                  <p>Aucune erreur détectée.</p>
                )}
              </>
            ) : (
              <>
                <button
                  className="wide primary"
                  disabled={!active || (!!r.length && !done)}
                  onClick={() => (done ? commit() : roll())}
                >
                  {!r.length ? (
                    <>
                      <Dices />
                      {auto ? "Tour adverse" : "Lancer les dés"}
                    </>
                  ) : rolling ? (
                    "Lancer…"
                  ) : done ? (
                    <>
                      <Check />
                      Valider le tour{" "}
                      {r.slice(0, 2).map((d, i) => (
                        <Die key={i} n={d} />
                      ))}
                    </>
                  ) : (
                    <>
                      {r.map((d, i) => (
                        <Die
                          key={i}
                          n={d}
                          used={
                            left.filter((x) => x === d).length <=
                            r.slice(0, i).filter((x) => x === d).length
                          }
                        />
                      ))}
                      {auto ? "Tour adverse" : "À jouer"}
                    </>
                  )}
                </button>
                <div className="grid grid-cols-2 gap-2 mt-3">
                  <button
                    disabled={!active || !m.length}
                    onClick={() => update({ m: m.slice(0, -1) })}
                  >
                    <Undo2 />
                    Annuler
                  </button>
                  <button
                    className={hint ? "chosen" : ""}
                    disabled={!legal.length}
                    onClick={() => {
                      show(!hint);
                      select(null);
                    }}
                  >
                    <Lightbulb />
                    Meilleur coup
                  </button>
                </div>
              </>
            )}
          </div>
          {!g.win && (
            <div className="pad coach">
              <h3>
                <GraduationCap />
                Coach
                <button
                  role="switch"
                  aria-checked={g.coach}
                  aria-label="Coach"
                  onClick={() =>
                    save({ ...data, g: { ...g, coach: !g.coach } })
                  }
                  className="switch ml-auto"
                >
                  <i />
                </button>
              </h3>
              {(g.coach || best) && <p aria-live="polite">{tip}</p>}
            </div>
          )}
          <div className="pad history">{history(reviewing)}</div>
          {error && <p>Sauvegarde locale indisponible.</p>}
        </aside>
      </main>
      {modal && (
        <div className="overlay" onClick={() => open("")}>
          <article onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center mb-5">
              <h2>{modal}</h2>
              <button
                className="icon ml-auto"
                title="Fermer"
                onClick={() => open("")}
              >
                <X />
              </button>
            </div>
            {modal === "Nouvelle partie" ? (
              <>
                <h3>
                  <Settings2 />
                  Mode de jeu
                </h3>
                {modes.map((v, i) => (
                  <button
                    key={i}
                    className={"wide " + (mode === i ? "chosen" : "")}
                    onClick={() => setMode(i)}
                  >
                    {v}
                  </button>
                ))}
                {mode !== 2 && (
                  <>
                    <h3>Niveau de l’adversaire</h3>
                    <div className="grid grid-cols-2 gap-2">
                      {levels.map((v, i) => (
                        <button
                          key={i}
                          className={level === i ? "chosen" : ""}
                          onClick={() => setLevel(i)}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <p>
                  Au premier lancer, le dé de gauche revient aux Ivoires. Le
                  plus grand commence avec les deux dés. Les égalités sont
                  relancées.
                </p>
                {(g.log.length || g.r.length) > 0 && (
                  <p>Commencer remplacera le match en cours.</p>
                )}
                <button className="wide primary" onClick={() => start()}>
                  Commencer
                </button>
              </>
            ) : modal === "Historique" ? (
              history(true)
            ) : (
              <>
                <p>Parties contre l’ordinateur, entraînement inclus.</p>
                {Object.entries({
                  "Parties jouées": stats.length,
                  Victoires: wins,
                  Défaites: stats.length - wins,
                  "Taux de victoire":
                    Math.round((100 * wins) / (stats.length || 1)) + " %",
                  "Série en cours":
                    stats.findIndex((x) => !x.win) < 0
                      ? wins
                      : stats.findIndex((x) => !x.win),
                }).map(([k, v]) => (
                  <p className="flex justify-between" key={k}>
                    {k}
                    <b>{v}</b>
                  </p>
                ))}
                <h3>Victoires par niveau</h3>
                {levels.map((l, i) => (
                  <p key={i}>
                    {l} · {stats.filter((x) => x.level === i && x.win).length} /{" "}
                    {stats.filter((x) => x.level === i).length}
                  </p>
                ))}
                <h3>Dernières parties</h3>
                {stats.slice(0, 10).map((x, i) => (
                  <p key={i}>
                    {x.date} · {levels[x.level]} ·{" "}
                    {x.win ? "Victoire" : "Défaite"}
                  </p>
                ))}
              </>
            )}
          </article>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
