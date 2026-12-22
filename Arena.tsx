import { useEffect, useRef, useState } from "react";
import {
  ArrowDownUp,
  Check,
  Dices,
  GraduationCap,
  History,
  Lightbulb,
  Undo2,
  Volume2,
  VolumeX,
  UserRound,
} from "lucide-react";
import WorkerAI from "./bot.worker?worker&inline";
import { Board, Die } from "./Board";
import { sound } from "./audio";
import {
  rank,
  lines,
  dice,
  notation,
  reason,
  feedback,
  pips,
  bar,
  off,
  type Move,
} from "./game";
import { bots, level, labels, grade, after } from "./engine";
import {
  commit,
  defaults,
  evaluate,
  finished,
  fresh,
  type Game,
} from "./model";
import { Portrait } from "./Portrait";
import { library } from "./library";
import { topics } from "./puzzles";

export function Arena({
  g,
  save,
  prefs,
  config,
  rating,
  review,
  exit,
  puzzle,
  attempt,
  next,
  study = false,
}: {
  g: Game;
  save: (g: Game) => void;
  prefs: typeof defaults;
  config: (x: Partial<typeof defaults>) => void;
  rating: number;
  review: () => void;
  exit: () => void;
  puzzle?: number;
  attempt?: (ok: boolean) => void;
  next?: () => void;
  study?: boolean;
}) {
  const quiz = puzzle !== undefined,
    live = !study && !quiz;
  const [sel, select] = useState<number | null>(null),
    [flip, rotate] = useState(false),
    [rolling, spin] = useState(false),
    [hint, show] = useState(0),
    [warning, warn] = useState(false),
    [error, setError] = useState(false),
    [risk, setRisk] = useState<number | null>(null),
    [answer, respond] = useState<boolean | null>(null),
    [editing, edit] = useState(study && !g.r.length),
    [tool, paint] = useState(1),
    [values, setValues] = useState([1, 2]),
    [msg, tell] = useState("");
  const plan = useRef<Move[]>([]),
    ticks = useRef(0);
  const { s, m, r, bot, coach, win } = g,
    local = bot < 0,
    auto = live && !local && s < 0 && !win;
  const p = after(g.p, s, m),
    left = r.slice();
  m.forEach((x) => left.splice(left.indexOf(x.d), 1));
  const active = !auto && !win && !rolling && !editing && answer === null;
  const legal =
    active && left.length
      ? lines(p, s, left).flatMap((l) => l.m.slice(0, 1))
      : [];
  const done = active && !!r.length && !legal.length;
  const evaluation = done && !quiz && coach ? evaluate(g) : null;
  const runningGrade =
    coach && active && m.length && !done && rank(g.p, s, r).length > 1
      ? labels[grade(Math.max(0, rank(g.p, s, r)[0].v - rank(p, s, left)[0].v))]
      : null;
  const big = !!evaluation && grade(evaluation.loss) === 5 && coach && live;
  const help = hint && legal.length ? rank(p, s, left)[0] : null;
  const solution = answer !== null ? rank(g.p, s, r)[0] : null;
  const arrows =
    solution?.m ??
    (hint === 2 ? help?.m : hint === 1 ? help?.m.slice(0, 1) : []) ??
    [];
  const opp = local ? "Joueur 2" : bots[bot][0];
  const name = (v: number) => (v === 1 ? (local ? "Joueur 1" : "Vous") : opp);
  const key = p.join();
  function update(ch: Partial<Game>) {
    save({ ...g, ...ch, seconds: g.seconds + ticks.current });
    ticks.current = 0;
    select(null);
    show(0);
    warn(false);
    tell("");
  }
  function roll() {
    sound("dice", prefs);
    let r = dice();
    if (!g.log.length) while (r.length === 4) r = dice();
    spin(true);
    update({ r, s: g.log.length ? s : r[0] > r[1] ? 1 : -1 });
  }
  useEffect(() => {
    if (rolling) {
      const id = setTimeout(() => spin(false), 670 / prefs.speed);
      return () => clearTimeout(id);
    }
  }, [rolling, prefs.speed]);
  useEffect(() => {
    if (!live || win) return;
    const id = setInterval(() => {
      if (!document.hidden) ticks.current++;
    }, 1000);
    return () => clearInterval(id);
  }, [live, win]);
  useEffect(() => {
    setRisk(null);
    if (!coach || auto || quiz || editing || win || !r.length) return;
    const worker = new WorkerAI();
    worker.onmessage = (e) => setRisk(e.data);
    worker.postMessage({ p, s });
    return () => worker.terminate();
  }, [key, s, coach, auto, editing, win, r.length]);
  function move(x: Move) {
    sound(x.b < 0 ? "off" : p[x.b] === -s ? "capture" : "move", prefs);
    update({ m: [...m, x] });
  }
  function validate() {
    if (quiz) {
      const ok = evaluate(g).loss < 0.01;
      respond(ok);
      attempt?.(ok);
      select(null);
      return;
    }
    if (big && !warning) {
      warn(true);
      return;
    }
    const q = commit({ ...g, seconds: g.seconds + ticks.current }, rating);
    if (q.win) sound(local || s === 1 ? "win" : "end", prefs);
    ticks.current = 0;
    plan.current = [];
    save(q);
    select(null);
    show(0);
    warn(false);
  }
  useEffect(() => {
    if (!live || win || rolling || error) return;
    let id: ReturnType<typeof setTimeout> | undefined,
      worker: Worker | undefined;
    const later = (f: () => void, ms: number) => {
      id = setTimeout(f, ms / prefs.speed);
    };
    if (auto) {
      if (!r.length) later(roll, 680);
      else if (!left.length) later(validate, 460);
      else if (plan.current.length)
        later(() => move(plan.current.shift()!), 530);
      else {
        worker = new WorkerAI();
        worker.onerror = () => setError(true);
        worker.onmessage = (e) => {
          plan.current = e.data;
          if (plan.current.length)
            later(() => move(plan.current.shift()!), 430);
          else later(validate, 680);
        };
        worker.postMessage({ p, s, r: left, bot });
      }
    } else if (done && (!m.length || prefs.auto) && !warning)
      later(validate, m.length ? 750 : 1100);
    return () => {
      clearTimeout(id);
      worker?.terminate();
    };
  }, [g, rolling, prefs, warning, error]);
  function click(i: number) {
    if (editing) {
      if (i < 0) return;
      const q = p.slice();
      if (tool === 0) q[i] -= Math.sign(q[i]);
      else if ((i === 0 || i === 25) && i !== bar(tool))
        return tell("Choisissez la barre de cette couleur.");
      else if (q[i] * tool < 0)
        return tell("Retirez les pions adverses avant de placer les vôtres.");
      else if (!off(q, tool)) return tell("Les 15 pions sont déjà placés.");
      else q[i] += tool;
      update({ p: q });
      return;
    }
    if (!active) return;
    const x = legal.find((a) => a.a === sel && a.b === i);
    if (x) move(x);
    else select(legal.some((a) => a.a === i) ? i : null);
  }
  const player = (v: number) => (
    <div className="player flex items-center gap-2">
      {v < 0 && !local ? <Portrait id={bot} /> : <UserRound size={20} />}
      <b>{name(v)}</b>
      <i className={"stone " + (v > 0 ? "ivory" : "")} />
      {v === s && (
        <span className="tag">
          {win ? "Victoire" : auto ? "En jeu" : "À jouer"}
        </span>
      )}
      <small className="ml-auto">{pips(p, v)} pips</small>
    </div>
  );
  const last = g.log
    .slice()
    .reverse()
    .find((t) => t.s === 1);
  const advice =
    hint === 1
      ? "Commencez par le déplacement indiqué. Cherchez ensuite comment utiliser les dés restants."
      : help
        ? reason(p, help.p, s)
        : evaluation
          ? (evaluation.choice ? labels[grade(evaluation.loss)] + " · " : "") +
            evaluation.tip
          : !r.length
            ? g.log.length
              ? "Lancez les dés pour commencer."
              : "Le premier dé est ivoire, le second noir. Le plus grand commence avec ces deux dés."
            : p[bar(s)]
              ? "Rentrez vos pions depuis la barre."
              : "Sélectionnez un pion puis une destination verte.";
  return (
    <main className="arena">
      <section>
        {player(flip ? 1 : -1)}
        <Board
          {...{
            p: answer !== null ? g.p : p,
            s,
            flip,
            sel,
            legal,
            rolling,
            left,
            click,
          }}
          moves={answer !== null ? [] : m}
          hint={arrows}
          roll={r}
          speed={prefs.speed}
          edit={editing}
        />
        {player(flip ? -1 : 1)}
      </section>
      <aside>
        <div className="pad">
          <div className="row">
            <h2>
              {quiz
                ? "Exercice " + (puzzle + 1)
                : study
                  ? "Analyse libre"
                  : local
                    ? "Duel local"
                    : g.help
                      ? "Entraînement"
                      : "Match"}
            </h2>
            <button
              className="icon ml-auto"
              title="Retourner le plateau"
              onClick={() => rotate(!flip)}
            >
              <ArrowDownUp />
            </button>
            <button
              className="icon"
              title="Son"
              onClick={() => config({ sound: !prefs.sound })}
            >
              {prefs.sound ? <Volume2 /> : <VolumeX />}
            </button>
          </div>
          {live && (
            <>
              {!local && (
                <div className="row profile">
                  <Portrait id={bot} />
                  <div>
                    <b>
                      {opp} · {level(bot)}
                    </b>
                    <small>{bots[bot][1]}</small>
                  </div>
                </div>
              )}
              <div className="row between">
                <small>
                  {name(1)} · {pips(p, 1)} pips
                </small>
                <b>{g.match.join(" – ")}</b>
                <small>
                  {opp} · {pips(p, -1)} pips
                </small>
              </div>
              <p>
                {g.target} pt{g.target > 1 ? "s" : ""} ·{" "}
                {local ? "Sur cet appareil" : g.help ? "Non classé" : "Classé"}
              </p>
            </>
          )}
          {quiz && (
            <p>
              {topics[library[puzzle].topic]} · Trouvez la meilleure séquence
              estimée.
            </p>
          )}
          {editing ? (
            <>
              <p>
                Choisissez un outil et cliquez sur les flèches ou sur la barre.
                Les pions absents sont sortis.
              </p>
              <div className="row">
                {["Retirer", "Ivoire", "Noir"].map((l, i) => (
                  <button
                    key={i}
                    className={tool === [0, 1, -1][i] ? "chosen" : ""}
                    onClick={() => paint([0, 1, -1][i])}
                  >
                    {l}
                  </button>
                ))}
              </div>
              <p>
                Ivoire · {15 - off(p, 1)}/15　 Noir · {15 - off(p, -1)}/15
              </p>
              <button
                className="wide"
                onClick={() => update({ p: Array(26).fill(0) })}
              >
                Vider le plateau
              </button>
              <button className="wide" onClick={() => update({ p: fresh().p })}>
                Position initiale
              </button>
              <p>Trait et dés</p>
              <div className="row">
                <select
                  aria-label="Trait"
                  value={s}
                  onChange={(e) => update({ s: +e.target.value })}
                >
                  <option value={1}>Ivoire</option>
                  <option value={-1}>Noir</option>
                </select>
                {values.map((v, i) => (
                  <select
                    key={i}
                    aria-label={"Dé " + (i + 1)}
                    value={v}
                    onChange={(e) =>
                      setValues(
                        values.map((x, j) => (i === j ? +e.target.value : x)),
                      )
                    }
                  >
                    {[1, 2, 3, 4, 5, 6].map((d) => (
                      <option key={d}>{d}</option>
                    ))}
                  </select>
                ))}
              </div>
              {msg && <p>{msg}</p>}
              <button
                className="wide primary"
                disabled={off(p, 1) === 15 || off(p, -1) === 15}
                onClick={() => {
                  edit(false);
                  update({ r: dice(values[0], values[1]) });
                }}
              >
                Étudier la position
              </button>
            </>
          ) : win ? (
            <>
              <h2>
                {s === 1 && !local ? "Victoire" : name(s) + " gagne"} ·{" "}
                {win === 2 ? "Mars +2" : "+1"}
              </h2>
              <p>
                {finished(g) ? "Match terminé" : "Manche terminée"}{" "}
                {g.delta !== 0 &&
                  " · " +
                    (g.delta > 0 ? "+" : "") +
                    g.delta +
                    " points de niveau"}
              </p>
              <button
                className="primary wide"
                onClick={() =>
                  save({
                    ...fresh(bot, g.target, coach),
                    ...(!finished(g) ? { match: g.match, help: g.help } : {}),
                  })
                }
              >
                {finished(g) ? "Revanche" : "Manche suivante"}
              </button>
              <button className="wide" onClick={review}>
                Bilan et analyse
              </button>
            </>
          ) : answer !== null && solution ? (
            <>
              <h3>{answer ? "Bravo !" : "À revoir"}</h3>
              <p>Votre jeu · {notation(m, s)}</p>
              <p>Suggestion · {notation(solution.m, s)}</p>
              <p>
                {feedback(p, solution.p, s)} {reason(g.p, solution.p, s)}
              </p>
              <button className="primary wide" onClick={next}>
                Exercice suivant
              </button>
              <button
                className="wide"
                onClick={() => {
                  respond(null);
                  update({ m: [] });
                }}
              >
                Réessayer
              </button>
            </>
          ) : (
            <>
              {r.length > 0 && (
                <div className="row throw">
                  {r.map((v, i) => (
                    <Die
                      key={i}
                      n={v}
                      used={
                        left.filter((x) => x === v).length <=
                        r.slice(0, i).filter((x) => x === v).length
                      }
                    />
                  ))}
                  <small>{m.length ? notation(m, s) : ""}</small>
                </div>
              )}
              {error ? (
                <button className="wide" onClick={() => setError(false)}>
                  Relancer le moteur
                </button>
              ) : (
                !study && (
                  <button
                    className="wide primary"
                    disabled={!active || (!!r.length && !done)}
                    onClick={() => (done ? validate() : roll())}
                  >
                    {!r.length ? (
                      <>
                        <Dices />
                        {auto ? "Tour adverse" : "Lancer les dés"}
                      </>
                    ) : rolling ? (
                      "Lancer…"
                    ) : auto ? (
                      "Tour adverse"
                    ) : done ? (
                      <>
                        <Check />
                        {quiz
                          ? "Vérifier"
                          : !m.length
                            ? "Passer"
                            : warning
                              ? "Confirmer le coup"
                              : "Valider le tour"}
                      </>
                    ) : (
                      "À vous de jouer"
                    )}
                  </button>
                )
              )}
              {done && !m.length && <p>Aucun déplacement possible.</p>}
              {warning && (
                <p className="warn">
                  Grosse erreur estimée. Vous pouvez encore annuler avant de
                  confirmer.
                </p>
              )}
              <div className="row actions">
                <button
                  disabled={!active || !m.length}
                  onClick={() => update({ m: m.slice(0, -1) })}
                >
                  <Undo2 />
                  Annuler
                </button>
                {!quiz && (
                  <button
                    disabled={!legal.length}
                    className={hint === 2 ? "chosen" : ""}
                    onClick={() => {
                      if (!g.help) update({ help: true });
                      show(hint === 2 ? 0 : 2);
                    }}
                  >
                    <Lightbulb />
                    Meilleur coup
                  </button>
                )}
              </div>
              {study && (
                <button
                  className="wide"
                  onClick={() => {
                    setValues(r.slice(0, 2));
                    update({ r: [], m: [], p });
                    edit(true);
                  }}
                >
                  Modifier la position
                </button>
              )}
            </>
          )}
        </div>
        {!quiz && !win && !editing && (
          <div className="pad coach">
            <h3>
              <GraduationCap />
              Coach
              {live && (
                <button
                  role="switch"
                  aria-checked={coach}
                  aria-label="Coach"
                  className="switch ml-auto"
                  onClick={() => update({ coach: !coach, help: true })}
                >
                  <i />
                </button>
              )}
            </h3>
            {coach || hint > 0 ? (
              <>
                {coach && legal.length > 0 && (
                  <button
                    className="wide"
                    onClick={() => show(hint === 1 ? 0 : 1)}
                  >
                    Indice
                  </button>
                )}
                <p>{auto ? "Calcul du jeu adverse…" : advice}</p>
                {help && <p>{notation(arrows, s)}</p>}
                {runningGrade && (
                  <p>
                    Jeu en cours · {runningGrade} si vous jouez la meilleure
                    suite estimée.
                  </p>
                )}
                {risk !== null && (
                  <p>Capture adverse possible sur {risk} jets sur 36.</p>
                )}
                {!r.length && last && last.choice && (
                  <p>Dernier tour · {labels[grade(last.loss)]}</p>
                )}
              </>
            ) : (
              !local &&
              !g.help && (
                <small>Activer une aide rend ce match non classé.</small>
              )
            )}
          </div>
        )}
        {live && (
          <div className="pad">
            <h3>
              <History />
              Historique
            </h3>
            <div className="scroll">
              {!g.log.length ? (
                <p>Aucun coup joué</p>
              ) : (
                g.log
                  .slice()
                  .reverse()
                  .map((t, i) => (
                    <p key={i}>
                      {g.log.length - i}. {name(t.s)} ·{" "}
                      {t.r.slice(0, 2).join("–")} · {notation(t.m, t.s)}
                    </p>
                  ))
              )}
            </div>
          </div>
        )}
        <div className="pad">
          <button className="wide" onClick={exit}>
            {live
              ? "Quitter le plateau"
              : study
                ? "Retour à l’analyse"
                : "Tous les exercices"}
          </button>
        </div>
      </aside>
    </main>
  );
}
