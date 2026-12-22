import { useState } from "react";
import {
  LineChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  CartesianGrid,
  YAxis,
  ReferenceLine,
} from "recharts";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { Board, Die } from "./Board";
import { decisions, fresh, type Game, type Turn } from "./model";
import { labels, grade, after, bots } from "./engine";
import { features, bar, notation } from "./game";

export function Graph({
  values,
  edge = false,
}: {
  values: number[];
  edge?: boolean;
}) {
  return (
    <div className="graph">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={values.map((v, i) => ({ v, i }))}
          margin={{ top: 12, right: 14, left: 0, bottom: 9 }}
        >
          <CartesianGrid
            vertical={false}
            stroke="#394043"
            strokeDasharray="3 5"
          />
          <YAxis
            width={43}
            domain={edge ? [-100, 100] : ["dataMin - 30", "dataMax + 30"]}
            tick={{ fill: "#95a1a5", fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          {edge && <ReferenceLine y={0} stroke="#9eaaa9" />}
          <Tooltip
            labelFormatter={(i) => (edge ? "Tour " + i : "Match " + i)}
            contentStyle={{
              background: "#171b1e",
              border: "none",
              borderRadius: 8,
            }}
          />
          <Line
            dataKey="v"
            name={edge ? "Avantage ivoire" : "Niveau"}
            type="linear"
            stroke="#38dba4"
            strokeWidth={2.5}
            dot={values.length < 18}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
export function cause(t: Turn) {
  const q = after(t.p, t.s, t.m),
    b = after(t.p, t.s, t.best);
  const f = features(q, t.s),
    h = features(b, t.s);
  if (Math.abs(b[bar(-t.s)]) > Math.abs(q[bar(-t.s)])) return 0;
  if (f.danger > h.danger + 0.4) return 1;
  if (f.wall < h.wall || f.blocks < h.blocks) return 2;
  return 3;
}
export const errors = [
  "Capture manquée",
  "Pion exposé",
  "Blocage manqué",
  "Course ou structure",
];
export function Review({
  g,
  back,
  replay,
  index,
  set,
}: {
  g: Game;
  back: () => void;
  replay: (g: Game) => void;
  index: number;
  set: (i: number) => void;
}) {
  const [view, change] = useState(0);
  const turns = decisions(g),
    t = g.log[index];
  const mistakes = turns
    .filter((t) => grade(t.loss) >= 3)
    .sort((a, b) => b.loss - a.loss);
  const quality = turns.length
    ? Math.round(
        turns.reduce((n, t) => n + Math.max(0, 100 - t.loss * 4), 0) /
          turns.length,
      ) + " %"
    : "—";
  const m = view === 2 ? t.best : t.m;
  return (
    <>
      <div className="row">
        <button onClick={back}>
          <ArrowLeft />
          Retour
        </button>
        <h2>Bilan de la manche</h2>
      </div>
      <div className="metrics">
        {[0, 3, 4, 5].map((i) => (
          <div key={i}>
            <small>{labels[i]}</small>
            <b>{turns.filter((l) => grade(l.loss) === i).length}</b>
          </div>
        ))}
        <div>
          <small>Qualité moyenne</small>
          <b>{quality}</b>
        </div>
      </div>
      <small>
        Décisions à dés identiques, hors jeux forcés. Qualité indicative · 100
        moins 4 par point d’écart heuristique, minimum 0.
      </small>
      <main className="arena review">
        <section>
          <Board
            p={view ? after(t.p, t.s, m) : t.p}
            moves={[]}
            s={t.s}
            flip={t.s < 0}
            sel={null}
            legal={[]}
            hint={view ? [] : m}
            roll={t.r}
            left={t.r}
            rolling={false}
            click={() => {}}
          />
          <div className="row between">
            <button
              aria-label="Tour précédent"
              disabled={!index}
              onClick={() => set(index - 1)}
            >
              <ChevronLeft />
            </button>
            <input
              type="range"
              min={0}
              max={g.log.length - 1}
              value={index}
              aria-label="Tour"
              onChange={(e) => set(+e.target.value)}
            />
            <button
              aria-label="Tour suivant"
              disabled={index >= g.log.length - 1}
              onClick={() => set(index + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        </section>
        <aside className="pad">
          <h3>
            Tour {index + 1}/{g.log.length} ·{" "}
            {t.s === 1 ? "Ivoire" : g.bot < 0 ? "Noir" : bots[g.bot][0]}{" "}
            {t.r.slice(0, 2).map((v, i) => (
              <Die key={i} n={v} />
            ))}
          </h3>
          {[
            "Départ",
            "Joué · " + notation(t.m, t.s),
            "Conseillé · " + notation(t.best, t.s),
          ].map((l, i) => (
            <button
              key={i}
              className={"wide " + (view === i ? "chosen" : "")}
              onClick={() => change(i)}
            >
              {l}
            </button>
          ))}
          <p>
            {t.choice ? labels[grade(t.loss)] : "Jeu forcé"} · {t.tip}
          </p>
          <button
            className="wide primary"
            onClick={() =>
              replay({ ...fresh(-1, 1, true), p: t.p, s: t.s, r: t.r })
            }
          >
            Rejouer cette position
          </button>
          <h3 className="mt-5">Principales erreurs</h3>
          {!mistakes.length ? (
            <p>Aucune erreur majeure détectée.</p>
          ) : (
            mistakes.slice(0, 4).map((x) => (
              <button
                key={g.log.indexOf(x)}
                className="wide"
                onClick={() => {
                  set(g.log.indexOf(x));
                  change(2);
                }}
              >
                Tour {g.log.indexOf(x) + 1} · {errors[cause(x)]}
              </button>
            ))
          )}
          {mistakes.length > 0 && (
            <p>
              {
                [
                  "Avant d’avancer, cherchez les pions adverses isolés.",
                  "Comparez les jets qui frappent vos pions isolés.",
                  "Cherchez deux cases fortes côte à côte.",
                  "Comparez plusieurs ordres de dés pour mieux répartir vos pions.",
                ][cause(mistakes[0])]
              }
            </p>
          )}
        </aside>
      </main>
      <div className="card">
        <h3>Avantage estimé · positif pour les Ivoires</h3>
        <Graph edge values={[0, ...g.log.map((l) => l.edge)]} />
        <small>
          Indice de position de −100 à +100, influencé par les dés. Ce n’est pas
          une probabilité de victoire.
        </small>
      </div>
    </>
  );
}
