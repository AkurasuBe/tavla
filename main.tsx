import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  Dices,
  Users,
  GraduationCap,
  Puzzle,
  ChartSpline,
  ChartNoAxesColumn,
  Settings,
  ChevronRight,
  Trophy,
  Menu,
  X,
  Play,
  ArrowRight,
  Flame,
  Target,
  Medal,
  CalendarDays,
  Check,
} from "lucide-react";
import { Arena } from "./Arena";
import { sound, setVolume } from "./audio";
import { Board, Die } from "./Board";
import { initial } from "./game";
import { Portrait } from "./Portrait";
import { Review, Graph, cause, errors } from "./Review";
import { bots, level, grade } from "./engine";
import { library } from "./library";
import { topics } from "./puzzles";
import {
  restore,
  migrate,
  persist,
  preferences,
  stats,
  defaults,
  decisions,
  ladder,
  fresh,
  today,
  finished,
  type Game,
  type Profile,
} from "./model";
import "./style.css";
import "./trainer.css";
const pages = [
  "Accueil",
  "Jouer",
  "Bots",
  "Entraînement",
  "Exercices",
  "Analyse",
  "Statistiques",
  "Paramètres",
];
const icons = [
  House,
  Dices,
  Users,
  GraduationCap,
  Puzzle,
  ChartSpline,
  ChartNoAxesColumn,
  Settings,
];
const dayId = () => Math.floor(Date.parse(today()) / 86400000) % library.length;
function App({ data, failed }: { data: Profile; failed: boolean }) {
  const [profile, store] = useState(data),
    [prefs, settings] = useState(preferences),
    [failure, fail] = useState(failed);
  const [page, go] = useState(0),
    [drawer, expand] = useState(false),
    [playing, enter] = useState(false),
    [pending, ask] = useState<Game | null>(null);
  const [study, setStudy] = useState<Game | null>(null),
    [quiz, setQuiz] = useState<number | null>(null),
    [archive, look] = useState<Game | null>(null),
    [index, set] = useState(0),
    [topic, filter] = useState(-1),
    [coachBot, pick] = useState(3);
  const { current, history, attempts } = profile;
  const { games, trend, rating, total, wins, record, rate, streak } =
    stats(profile);
  const points = attempts.reduce((n, a) => n + a.points, 0),
    series = attempts.findIndex((a) => !a.ok);
  const solved = new Set(attempts.filter((a) => a.ok).map((a) => a.id));
  const daily = dayId();
  useEffect(() => {
    persist(profile).catch(() => fail(true));
  }, [profile]);
  function config(o: Partial<typeof defaults>) {
    const next = { ...prefs, ...o };
    setVolume(next);
    settings(next);
    try {
      localStorage.setItem("trainerPrefs", JSON.stringify(next));
    } catch {
      fail(true);
    }
  }
  function navigate(i: number) {
    go(i);
    enter(false);
    expand(false);
    look(null);
    setStudy(null);
    setQuiz(null);
    window.scrollTo(0, 0);
  }
  function resume() {
    navigate(1);
    enter(true);
  }
  function start(g: Game, confirm = false) {
    if (
      !confirm &&
      current &&
      !finished(current) &&
      (current.log.length || current.r.length || current.match.some(Boolean))
    )
      return ask(g);
    ask(null);
    store({ ...profile, current: g });
    resume();
  }
  const quick = () =>
    start(fresh(Math.max(0, Math.min(9, Math.round((rating - 400) / 200)))));
  function review(g: Game) {
    navigate(5);
    look(g);
    set(0);
  }
  function exercise(id: number) {
    navigate(4);
    setQuiz(id);
    setStudy({ ...fresh(-1), p: library[id].p, r: library[id].r });
  }
  function attempt(ok: boolean) {
    if (quiz === null) return;
    store({
      ...profile,
      attempts: [
        {
          id: quiz,
          ok,
          day: today(),
          points: ok && !solved.has(quiz) ? 10 + 5 * Math.floor(quiz / 12) : 0,
        },
        ...attempts,
      ],
    });
  }
  const control = (
    <div className="row targets">
      {[1, 3, 5, 7, 9].map((n) => (
        <button
          key={n}
          className={prefs.target === n ? "chosen" : ""}
          onClick={() => config({ target: n })}
        >
          {n}
        </button>
      ))}
      <small>points</small>
    </div>
  );
  const arena = { prefs, config, rating };
  const recent = (list: Game[]) => (
    <div className="records">
      {!list.length && <p>Vos manches terminées apparaîtront ici.</p>}
      {list.map((g, i) => (
        <button key={i} onClick={() => review(g)}>
          {g.bot >= 0 ? <Portrait id={g.bot} /> : <Users />}
          <span>
            {g.bot < 0 ? "Duel local" : bots[g.bot][0]}
            <small>
              {g.date}
              {g.help ? " · Assistée" : ""}
            </small>
          </span>
          <b className="ml-auto">{g.match.join(" – ")}</b>
          <span className={g.s === 1 ? "green" : "muted"}>
            {g.bot < 0
              ? g.s === 1
                ? "Ivoire"
                : "Noir"
              : g.s === 1
                ? "Victoire"
                : "Défaite"}
            {g.win === 2 ? " · Mars" : ""}
          </span>
          <ChevronRight />
        </button>
      ))}
    </div>
  );
  const metrics = (
    <div className="metrics">
      {[
        [Medal, "Niveau estimé", rating + " · " + ladder(rating)],
        [Target, "Victoires", rate],
        [Flame, "Série en cours", streak],
      ].map(([Icon, label, v]: any) => (
        <div key={label}>
          <Icon />
          <small>{label}</small>
          <b>{v}</b>
        </div>
      ))}
    </div>
  );
  const progress = (
    <div className="card">
      <h3>
        <ChartSpline />
        Progression{" "}
        <small className="ml-auto">Record · {Math.max(...trend)}</small>
      </h3>
      <Graph values={trend} />
      <small>
        {trend.length - 1} match(s) classé(s) · Niveau interne, départ à 800
      </small>
    </div>
  );
  const exerciseInfo = (
    <div className="metrics">
      <div>
        <small>Score exercices</small>
        <b>{points}</b>
      </div>
      <div>
        <small>Réussis</small>
        <b>{solved.size}/35</b>
      </div>
      <div>
        <small>Série</small>
        <b>{series < 0 ? attempts.length : series}</b>
      </div>
    </div>
  );
  const dailyCard = (
    <div className="card daily">
      <h3>
        <CalendarDays />
        Exercice du jour
      </h3>
      <div className="row">
        {library[daily].r.slice(0, 2).map((n, i) => (
          <Die n={n} key={i} />
        ))}
        <b>{topics[library[daily].topic]}</b>
      </div>
      <small>
        {attempts.some((a) => a.day === today() && a.id === daily && a.ok)
          ? "Réussi aujourd’hui"
          : "Trouvez le meilleur jeu des Ivoires."}
      </small>
      <button className="wide new" onClick={() => exercise(daily)}>
        Résoudre <ArrowRight />
      </button>
    </div>
  );
  const resumeButton = current && (
    <button onClick={resume}>
      {current.win ? "Voir le résultat" : "Reprendre la partie"}
      <ChevronRight />
    </button>
  );
  const opponents = bots.map(([name, style, quote], i) => {
    const all = games.filter((g) => g.bot === i),
      won = all.filter((g) => g.s === 1).length;
    return (
      <div key={name} className="card opponent">
        <div className="row">
          <Portrait id={i} />
          <div>
            <h3>
              {name} {won > 0 && <Trophy />}
            </h3>
            <small>
              {level(i)} · {style}
            </small>
          </div>
        </div>
        {page === 2 && <p>« {quote} »</p>}
        <small>
          {won} victoire(s) sur {all.length} manches
        </small>
        {page === 2 && (
          <button
            className="wide"
            onClick={() => start(fresh(i, prefs.target))}
          >
            Défier {name}
          </button>
        )}
      </div>
    );
  });
  const turns = games.flatMap(decisions).filter((t) => grade(t.loss) >= 3);
  const rolls = games.flatMap((g) =>
    g.log.filter((t) => t.s === 1).flatMap((t) => t.r.slice(0, 2)),
  );
  const seconds =
    history.reduce((a, g) => a + g.seconds, 0) +
    (current && !current.win ? current.seconds : 0);
  const menu = (
    <>
      <div className="logoRow">
        <Dices />
        <b>
          Tavla <span>Trainer</span>
        </b>
      </div>
      {pages.map((l, i) => {
        const Icon = icons[i];
        return (
          <button
            key={i}
            className={page === i ? "on" : ""}
            onClick={() => navigate(i)}
          >
            <Icon />
            {l}
          </button>
        );
      })}
    </>
  );
  return (
    <div className="shell">
      <div className="mobilebar">
        <button onClick={() => expand(!drawer)} aria-label="Menu">
          {drawer ? <X /> : <Menu />}
        </button>
        <b>Tavla Trainer</b>
      </div>
      {drawer && <div className="shade" onClick={() => expand(false)} />}
      <nav className={drawer ? "rail open" : "rail"}>{menu}</nav>
      <div className={"space " + (playing || study ? "full" : "")}>
        {failure && (
          <p className="warn">
            Enregistrement local indisponible. Gardez cette fenêtre ouverte.
          </p>
        )}
        {playing && current ? (
          <Arena
            {...arena}
            g={current}
            save={(q) =>
              store({
                ...profile,
                current: q,
                history: q.win && !current.win ? [q, ...history] : history,
              })
            }
            review={() => review(current)}
            exit={() => navigate(1)}
          />
        ) : study ? (
          <Arena
            key={quiz ?? "libre"}
            {...arena}
            study={quiz === null}
            g={study}
            save={setStudy}
            exit={() => {
              setStudy(null);
              setQuiz(null);
            }}
            review={() => {}}
            puzzle={quiz ?? undefined}
            attempt={attempt}
            next={() => exercise((quiz! + 1) % 35)}
          />
        ) : archive ? (
          <Review
            g={archive}
            index={index}
            set={set}
            replay={setStudy}
            back={() => look(null)}
          />
        ) : (
          <>
            <div className="row between heading">
              <h1>{pages[page]}</h1>
              {page !== 0 && page !== 1 && resumeButton}
            </div>
            {page === 0 && (
              <>
                <div className="hero">
                  <div>
                    <h1>À vous de jouer</h1>
                    <p>Une partie rapide à votre niveau.</p>
                    <div className="row">
                      <button className="primary" onClick={quick}>
                        <Play />
                        Jouer maintenant
                      </button>
                      {resumeButton}
                    </div>
                  </div>
                  <div className="preview" aria-hidden="true">
                    <Board
                      p={current?.p ?? initial()}
                      s={1}
                      moves={[]}
                      flip={false}
                      sel={null}
                      legal={[]}
                      hint={[]}
                      roll={[]}
                      left={[]}
                      rolling={false}
                      click={() => {}}
                    />
                  </div>
                </div>
                {metrics}
                <div className="split">
                  {progress}
                  {dailyCard}
                </div>
                <div className="card">
                  <div className="row between">
                    <h3>Dernières parties</h3>
                    <button className="plain" onClick={() => navigate(5)}>
                      Tout voir <ChevronRight />
                    </button>
                  </div>
                  {recent(history.slice(0, 4))}
                </div>
              </>
            )}
            {page === 1 && (
              <div className="card menuList">
                {resumeButton}
                <button className="primary" onClick={quick}>
                  <Dices />
                  Partie rapide · 1 point
                </button>
                <button onClick={() => navigate(2)}>
                  <Users />
                  Choisir un bot
                </button>
                <button onClick={() => navigate(3)}>
                  <GraduationCap />
                  Entraînement avec coach
                </button>
                <h3>Duel local</h3>
                {control}
                <button onClick={() => start(fresh(-1, prefs.target))}>
                  Jouer à deux sur cet appareil
                </button>
              </div>
            )}
            {page === 2 && (
              <>
                <p>Objectif du match · niveaux indicatifs</p>
                {control}
                <div className="cards">{opponents}</div>
              </>
            )}
            {page === 3 && (
              <div className="card menuList">
                <h2>Jouer avec le coach</h2>
                <p>
                  Comparez les coups, vérifiez les risques de capture et recevez
                  un avertissement avant une grosse erreur. Aucun point de
                  niveau en jeu.
                </p>
                <div className="row">
                  <Portrait id={coachBot} />
                  <select
                    aria-label="Adversaire"
                    value={coachBot}
                    onChange={(e) => pick(+e.target.value)}
                  >
                    {bots.map(([n, s], i) => (
                      <option value={i} key={n}>
                        {n} · {level(i)} · {s}
                      </option>
                    ))}
                  </select>
                </div>
                {control}
                <button
                  className="primary"
                  onClick={() => start(fresh(coachBot, prefs.target, true))}
                >
                  S’entraîner avec {bots[coachBot][0]}
                </button>
                <button onClick={() => navigate(4)}>Faire des exercices</button>
              </div>
            )}
            {page === 4 && (
              <>
                {exerciseInfo}
                <div className="split">
                  {dailyCard}
                  <div className="card menuList">
                    <h3>Parcours progressif</h3>
                    <small>
                      35 positions classées par nombre de solutions finales
                      légales. Le premier succès rapporte 10, 15 ou 20 points.
                    </small>
                    <button
                      onClick={() => exercise(Math.floor(Math.random() * 35))}
                    >
                      Exercice aléatoire
                    </button>
                    <select
                      aria-label="Catégorie"
                      value={topic}
                      onChange={(e) => filter(+e.target.value)}
                    >
                      <option value={-1}>Toutes les catégories</option>
                      {topics.map((l, i) => (
                        <option key={i} value={i}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="cards">
                  {library.map(
                    (x, i) =>
                      (topic < 0 || topic === x.topic) && (
                        <button
                          key={i}
                          className="exercise"
                          onClick={() => exercise(i)}
                        >
                          {i + 1}. {topics[x.topic]}
                          <small>
                            {
                              ["Facile", "Moyen", "Difficile"][
                                Math.floor(i / 12)
                              ]
                            }
                          </small>
                          {solved.has(i) && <Check />}
                        </button>
                      ),
                  )}
                </div>
              </>
            )}
            {page === 5 && (
              <div className="card menuList">
                <button
                  className="primary"
                  onClick={() => setStudy(fresh(-1, 1, true))}
                >
                  Analyse libre d’une position
                </button>
                <h2>Manches à revoir</h2>
                {recent(history)}
              </div>
            )}
            {page === 6 && (
              <>
                {metrics}
                <div className="metrics">
                  {Object.entries({
                    "Manches solo": total,
                    Victoires: wins,
                    Défaites: total - wins,
                    "Meilleure série": record,
                    "Temps de jeu":
                      Math.floor(seconds / 60) +
                      " min " +
                      (seconds % 60) +
                      " s",
                  }).map(([k, v]) => (
                    <div key={k}>
                      <small>{k}</small>
                      <b>{v}</b>
                    </div>
                  ))}
                </div>
                {progress}
                <div className="split">
                  <div className="card">
                    <h3>Vos dés · {rolls.length} valeurs</h3>
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <div className="row freq" key={n}>
                        <Die n={n} />
                        <progress
                          max={rolls.length || 1}
                          value={rolls.filter((v) => v === n).length}
                        />
                        {rolls.filter((v) => v === n).length}
                      </div>
                    ))}
                  </div>
                  <div className="card">
                    <h3>Erreurs fréquentes</h3>
                    {errors
                      .map((name, i) => ({
                        name,
                        count: turns.filter((t) => cause(t) === i).length,
                      }))
                      .sort((a, b) => b.count - a.count)
                      .map((x) => (
                        <p key={x.name}>
                          {x.name} · {x.count}
                        </p>
                      ))}
                  </div>
                </div>
                {exerciseInfo}
                <h2>Résultats par bot</h2>
                <div className="cards">{opponents}</div>
                {profile.legacy.length > 0 && (
                  <p>
                    {profile.legacy.length} anciennes parties incluses dans le
                    total solo, sans attribution à un bot.
                  </p>
                )}
                <div className="card">
                  <h3>Historique</h3>
                  {recent(history)}
                </div>
              </>
            )}
            {page === 7 && (
              <div className="card menuList">
                <label>
                  Vitesse des animations
                  <select
                    value={prefs.speed}
                    onChange={(e) => config({ speed: +e.target.value })}
                  >
                    <option value={0.65}>Lente</option>
                    <option value={1}>Normale</option>
                    <option value={1.6}>Rapide</option>
                  </select>
                </label>
                <label>
                  Effets sonores
                  <input
                    type="checkbox"
                    checked={prefs.sound}
                    onChange={(e) => config({ sound: e.target.checked })}
                  />
                </label>
                <label>
                  Volume · {prefs.volume} %
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    disabled={!prefs.sound}
                    value={prefs.volume}
                    onChange={(e) => config({ volume: Number(e.target.value) })}
                  />
                </label>
                <div
                  className="row flex-wrap"
                  aria-label="Écouter les effets sonores"
                >
                  {(
                    ["move", "capture", "dice", "off", "win", "end"] as const
                  ).map((id, i) => (
                    <button
                      key={id}
                      disabled={!prefs.sound || !prefs.volume}
                      onClick={() => sound(id, prefs)}
                    >
                      {
                        [
                          "Pion",
                          "Capture",
                          "Dés",
                          "Sortie",
                          "Victoire",
                          "Défaite",
                        ][i]
                      }
                    </button>
                  ))}
                </div>
                <label>
                  Valider automatiquement le tour
                  <input
                    type="checkbox"
                    checked={prefs.auto}
                    onChange={(e) => config({ auto: e.target.checked })}
                  />
                </label>
                <h3>Objectif par défaut</h3>
                {control}
                <small>
                  Les parties sont enregistrées sur cet appareil. Pour jouer
                  hors ligne, installez l’application depuis le menu de votre
                  navigateur après avoir ouvert la version publiée.
                </small>
              </div>
            )}
          </>
        )}
      </div>
      {pending && (
        <div className="overlay">
          <article>
            <h2>Remplacer le match en cours ?</h2>
            <p>La manche en cours ne pourra plus être reprise.</p>
            <button
              className="primary wide"
              onClick={() => start(pending, true)}
            >
              Commencer
            </button>
            <button className="wide" onClick={() => ask(null)}>
              Annuler
            </button>
          </article>
        </div>
      )}
    </div>
  );
}
const root = createRoot(document.getElementById("root")!);
restore()
  .then((data) => root.render(<App data={data} failed={false} />))
  .catch(() => root.render(<App data={migrate()} failed />));
if (
  import.meta.env.PROD &&
  location.protocol !== "file:" &&
  "serviceWorker" in navigator
)
  navigator.serviceWorker.register("./sw.js");
