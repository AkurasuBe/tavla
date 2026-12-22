import { useRef, useLayoutEffect } from "react";
import { bar, point, off, type Move } from "./game.ts";

// Locally generated, continuous walnut grain.
function timber() {
  const c = document.createElement("canvas");
  c.width = 1500;
  c.height = 1100;
  const ctx = c.getContext("2d")!,
    im = ctx.createImageData(c.width, c.height);
  let seed = 127;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const noise = Float32Array.from({ length: 65536 }, () => rnd() - 0.5);
  function sample(x: number, y: number) {
    const a = Math.floor(x),
      b = Math.floor(y),
      f = x - a,
      g = y - b;
    const j = a + 347 * b;
    return (
      (noise[j & 65535] * (1 - f) + noise[(j + 1) & 65535] * f) * (1 - g) +
      (noise[(j + 347) & 65535] * (1 - f) + noise[(j + 348) & 65535] * f) * g
    );
  }
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++) {
      const t =
        y +
        32 * sample(x / 420, y / 190) +
        8 * sample(x / 160, y / 90) +
        1.4 * sample(x / 47, y / 28) +
        6 * Math.sin(x / 210 + y / 73);
      const ring = t * 0.19 + 2 * sample(x / 170, t / 24);
      const pore = sample(x / 13, t * 1.1);
      const j = 4 * (y * c.width + x),
        v =
          130 +
          38 * sample(x / 360, t / 58) +
          30 * sample(x / 120, t / 8) +
          12 * Math.sin(ring) +
          6 * Math.sin(ring * 2.08) +
          26 * sample(x / 52, t * 0.62) -
          Math.max(0, pore - 0.2) * 135 +
          19 * (rnd() - 0.5);
      im.data[j] = im.data[j + 1] = im.data[j + 2] = v;
      im.data[j + 3] = 255;
    }
  ctx.putImageData(im, 0, 0);
  return c.toDataURL();
}
const grain = timber();
const seq = (n: number) => Array.from({ length: n }, (_, i) => i);
export function Die({
  n,
  used = false,
  cube = false,
}: {
  n: number;
  used?: boolean;
  cube?: boolean;
}) {
  if (cube) {
    const side = [1, 2, 3].filter((i) => i !== n && 7 - i !== n);
    const [a, b] = side;
    const right = [1, 3, 5].includes(n) ? a : b;
    const top = right === a ? b : a;
    return (
      <span className={"toss " + (used ? "used" : "")}>
        <span className="cube">
          {[n, 7 - n, right, 7 - right, top, 7 - top].map((v) => (
            <Die n={v} key={v} />
          ))}
        </span>
      </span>
    );
  }
  return (
    <span className={"die " + (used ? "used" : "")} aria-label={"Dé " + n}>
      {seq(9).map((i) => (
        <i
          key={i}
          style={{
            opacity: ["", "4", "08", "048", "0268", "02468", "023568"][
              n
            ].includes(String(i))
              ? 1
              : 0,
          }}
        />
      ))}
    </span>
  );
}
type Props = {
  moves: Move[];
  p: number[];
  s: number;
  flip: boolean;
  sel: number | null;
  speed?: number;
  edit?: boolean;
  legal: Move[];
  hint: Move[];
  roll: number[];
  left: number[];
  rolling: boolean;
  click: (i: number) => void;
};
export function Board({
  speed = 1,
  edit = false,
  moves,
  p,
  s,
  flip,
  sel,
  legal,
  hint,
  roll,
  left,
  rolling,
  click,
}: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<number[] | null>(null);
  const dropped = useRef<number[] | null>(null);
  const ghost = useRef<SVGUseElement>(null);
  const previous = useRef({ moves, p, s, flip });
  function clearDrag() {
    ghost.current!.style.display = "none";
    svg.current?.querySelector(".lifted")?.classList.remove("lifted");
    drag.current = null;
  }
  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = { moves, p, s, flip };
    const drop = dropped.current;
    dropped.current = null;
    if (
      old.s !== s ||
      old.flip !== flip ||
      Math.abs(old.moves.length - moves.length) !== 1 ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const undo = moves.length < old.moves.length;
    const { a, b } = (undo ? old.moves : moves).at(-1)!;
    if ((p[a] - old.p[a]) * s !== (undo ? 1 : -1)) return;
    const root = svg.current!;
    function travel(
      from: number,
      to: number,
      color: number,
      start?: number[] | null,
      delay = 0,
    ) {
      const locate = (i: number, q: number[]) =>
        xy(i, Math.min(4, Math.max(0, Math.abs(q[i] ?? 0) - 1)));
      const [x, y] = start ?? locate(from, old.p),
        [u, v] = locate(to, p);
      const scale = (i: number) =>
        i < 0 ? 0.32 : i === 0 || i === 25 ? 0.66 : 1;
      const node = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "use",
      );
      node.setAttribute("href", "#chip" + color);
      node.style.pointerEvents = "none";
      root.appendChild(node);
      const duration = start
        ? 145
        : Math.min(380, 210 + Math.hypot(u - x, v - y) * 0.21);
      const frames = seq(15).map((i) => {
        const t = i / 14,
          h = 4 * t * (1 - t);
        return {
          transform: `translate(${x + (u - x) * t}px,${y + (v - y) * t - h * (start ? 4 : 24)}px) scale(${(start ? 1.08 : scale(from)) * (1 - t) + scale(to) * t + 0.09 * h})`,
        };
      });
      const anim = node.animate(frames, {
        duration: duration / speed,
        delay: delay / speed,
        fill: "both",
        easing: "cubic-bezier(.27,.02,.22,1)",
      });
      const dest = root.querySelector('[data-top="' + to + '"]');
      if (to >= 0 && Math.abs(p[to]) <= 5)
        dest?.animate([{ opacity: 0 }, { opacity: 0 }], {
          duration: (duration + delay) / speed,
        });
      anim.onfinish = () => node.remove();
    }
    travel(undo ? b : a, undo ? a : b, s, drop);
    if (b > 0 && (undo ? p : old.p)[b] === -s)
      travel(
        undo ? bar(-s) : b,
        undo ? b : bar(-s),
        -s,
        undefined,
        undo ? 0 : 80,
      );
  }, [moves, p, s, flip]);
  const view = flip ? -1 : 1;
  function xy(i: number, k = 0) {
    if (i < 0) return [450, s === view ? 658 : 22];
    if (i === 0 || i === 25)
      return [
        450,
        (i === bar(view) ? 143 : 537) + (i === bar(view) ? 1 : -1) * k * 24,
      ];
    const j = point(i, view),
      col = j > 12 ? j - 13 : 12 - j;
    return [
      63 + 66 * col + (col >= 6 ? 48 : 0),
      j > 12 ? 63 + k * 61 : 617 - k * 61,
    ];
  }
  function pos(i: number) {
    return xy(i, Math.min(4, Math.max(0, Math.abs(p[i] || 0) - 1)));
  }
  function target(e: React.PointerEvent) {
    const v = svg.current!,
      pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(
        v.getScreenCTM()!.inverse()!,
      );
    const x = pt.x,
      y = pt.y;
    const col = Math.max(
      0,
      Math.min(11, Math.floor((x - 30 - (x > 450 ? 48 : 0)) / 66)),
    );
    return [
      Math.abs(x - 450) < 24
        ? y < 75 || y > 605
          ? -1
          : edit
            ? bar(y < 340 ? view : -view)
            : bar(s)
        : point(y < 340 ? 13 + col : 12 - col, view),
      x,
      y,
    ];
  }
  const dest = (i: number) => legal.some((m) => m.a === sel && m.b === i);
  return (
    <div
      className="board relative"
      style={{ "--speed": speed } as React.CSSProperties}
    >
      <svg
        viewBox="0 0 900 680"
        ref={svg}
        onPointerDown={(e) => {
          const [i, x, y] = target(e);
          if (dest(i)) {
            click(i);
            return;
          }
          if (legal.some((m) => m.a === i)) {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = [i, x, y];
            click(i);
          } else click(i);
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const [a, u, v] = drag.current,
            [, x, y] = target(e);
          if (
            Math.hypot(x - u, y - v) < 5 &&
            ghost.current!.style.display !== "block"
          )
            return;
          const el = ghost.current!;
          el.style.display = "block";
          el.setAttribute("transform", `translate(${x} ${y}) scale(1.08)`);
          svg
            .current!.querySelector('[data-top="' + a + '"]')
            ?.classList.add("lifted");
        }}
        onPointerCancel={clearDrag}
        onPointerUp={(e) => {
          if (drag.current) {
            const [i, x, y] = target(e);
            if (i !== drag.current[0] && dest(i)) {
              dropped.current = [x, y];
              click(i);
            }
            clearDrag();
          }
        }}
      >
        <defs>
          <pattern
            id="wood"
            width="900"
            height="680"
            patternUnits="userSpaceOnUse"
          >
            <image
              href={grain}
              width="900"
              height="680"
              preserveAspectRatio="none"
            />
          </pattern>
          <linearGradient id="frame" x2="0" y2="1">
            <stop stopColor="#85482e" />
            <stop offset=".45" stopColor="#492316" />
            <stop offset="1" stopColor="#763e26" />
          </linearGradient>
          <linearGradient id="field" x2=".3" y2="1">
            <stop stopColor="#ce945f" />
            <stop offset=".52" stopColor="#b37749" />
            <stop offset="1" stopColor="#ca9059" />
          </linearGradient>
          {["w", "b"].map((id, i) => (
            <radialGradient id={id} key={id} cx=".36" cy=".24" r=".8">
              {(i
                ? ["#575453", "#292727", "#151414", "#090808"]
                : ["#fffef3", "#fff5dc", "#edd7ae", "#ad8155"]
              ).map((c, k) => (
                <stop key={k} offset={[0, 0.45, 0.83, 1][k]} stopColor={c} />
              ))}
            </radialGradient>
          ))}
          <linearGradient id="brass">
            {[
              "#78451d",
              "#e1b466",
              "#fff1ad",
              "#af7130",
              "#704321",
              "#edc37b",
            ].map((c, i) => (
              <stop key={i} offset={i / 5} stopColor={c} />
            ))}
          </linearGradient>
          <linearGradient id="rim" x2=".28" y2="1">
            <stop stopColor="#ffffff" stopOpacity=".78" />
            <stop offset=".37" stopColor="#fff" stopOpacity=".15" />
            <stop offset=".8" stopColor="#170c08" stopOpacity=".38" />
            <stop offset="1" stopColor="#190e09" stopOpacity=".75" />
          </linearGradient>
          <radialGradient id="shadow">
            <stop offset=".7" stopColor="#160803" stopOpacity=".8" />
            <stop offset="1" stopColor="#140904" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="recess" x2="0" y2="1">
            <stop stopColor="#180b04" stopOpacity=".68" />
            <stop offset=".024" stopColor="#281102" stopOpacity=".1" />
            <stop offset=".12" stopColor="#431802" stopOpacity="0" />
            <stop offset=".92" stopColor="#431802" stopOpacity="0" />
            <stop offset="1" stopColor="#210b03" stopOpacity=".27" />
          </linearGradient>
          <linearGradient id="side">
            <stop stopColor="#1c0901" stopOpacity=".5" />
            <stop offset=".04" stopColor="#1c0901" stopOpacity="0" />
            <stop offset=".96" stopColor="#1c0901" stopOpacity="0" />
            <stop offset="1" stopColor="#1c0901" stopOpacity=".35" />
          </linearGradient>
          <marker
            id="arrow"
            markerWidth="4"
            markerHeight="4"
            refX="3"
            refY="2"
            orient="auto"
          >
            <path d="M0 0L4 2L0 4Z" fill="#00ffc3" />
          </marker>
          {[-1, 1].map((t) => (
            <g key={t} id={"chip" + t}>
              <ellipse cy="6" cx="1" rx="36" ry="35" fill="url(#shadow)" />
              <circle cy="3" r="30" fill={t > 0 ? "#976639" : "#070504"} />
              <circle
                r="30"
                fill={t > 0 ? "url(#w)" : "url(#b)"}
                stroke={t > 0 ? "#a67042" : "#060506"}
              />
              <circle
                r="28.6"
                fill="none"
                stroke="url(#rim)"
                strokeWidth="2.4"
              />
              <circle
                r="25.6"
                fill="none"
                stroke={t > 0 ? "#ba8b5266" : "#0008"}
                strokeWidth=".85"
              />
              <circle
                r="23"
                fill="none"
                stroke={t > 0 ? "#bc955f" : "#080706"}
                strokeWidth="2.6"
              />
              <circle
                r="22.8"
                fill="none"
                stroke="url(#rim)"
                transform="rotate(180)"
                strokeWidth="2"
              />
              <circle
                r="20.7"
                fill={t > 0 ? "url(#w)" : "url(#b)"}
                stroke="url(#rim)"
                strokeWidth="1.1"
              />
              <path
                d="M-17 -9Q-8 -24 9 -17Q-5 -16 -17 -9"
                fill="#fff"
                opacity={t > 0 ? 0.66 : 0.16}
              />
              <path
                d="M-24 -13A27 27 0 0 1 4 -27"
                fill="none"
                stroke="#fff"
                strokeWidth="1.4"
                opacity=".56"
              />
            </g>
          ))}
        </defs>
        <rect width="900" height="680" fill="url(#frame)" />
        {[30, 474].map((x) => (
          <g key={x}>
            <rect
              x={x - 4}
              y="26"
              width="404"
              height="628"
              stroke="#e4a675"
              fill="#34190e"
            />
            <rect x={x} y="30" width="396" height="620" fill="url(#field)" />
          </g>
        ))}
        {seq(24).map((k) => {
          const i = k + 1,
            [x, y] = xy(i),
            top = y < 340;
          return (
            <g key={i}>
              <path
                stroke="#40200e"
                strokeWidth="1.1"
                strokeLinejoin="round"
                fill={k % 2 ? "#482218" : "#f5d6a4"}
                d={`M${x - 32} ${top ? 30 : 650}h64l-32 ${top ? 245 : -245}Z`}
              />
              <path
                d={`M${x - 28} ${top ? 31 : 649}l28 ${top ? 214 : -214}l28 ${top ? -214 : 214}`}
                fill="none"
                stroke={k % 2 ? "#f1bd76" : "#946235"}
                opacity=".62"
                strokeWidth="1"
              />
            </g>
          );
        })}
        <rect
          width="900"
          height="680"
          fill="url(#wood)"
          style={{ mixBlendMode: "overlay" }}
          opacity=".88"
        />
        <rect
          x="4"
          y="4"
          width="892"
          height="672"
          rx="8"
          stroke="#ffdaad55"
          fill="none"
        />
        {[30, 474].map((x) => (
          <g key={x}>
            <rect x={x} y="30" width="396" height="620" fill="url(#recess)" />
            <rect x={x} y="30" width="396" height="620" fill="url(#side)" />
            <rect
              x={x - 6}
              y="24"
              width="408"
              height="632"
              stroke="#ffc47677"
              fill="none"
            />
          </g>
        ))}
        <path d="M433 4V676M467 4V676" stroke="#ffc47666" />
        <path d="M450 46V634" stroke="#210d09" strokeWidth="2" />
        {[108, 572].map((y) => (
          <g key={y}>
            <rect
              x="432"
              y={y - 17}
              width="36"
              height="34"
              rx="4"
              fill="#381e15"
            />
            <rect
              x="434"
              y={y - 16}
              width="32"
              height="30"
              rx="3"
              fill="url(#brass)"
            />
            {[439, 461].map((x) => (
              <g key={x}>
                {[-9, 9].map((v) => (
                  <g key={v}>
                    <circle
                      cx={x}
                      cy={y + v}
                      r="2.6"
                      fill="url(#brass)"
                      stroke="#62391a"
                    />
                    <path
                      d={`M${x - 1.6} ${y + v - 1}l3.2 2`}
                      stroke="#5b3418"
                    />
                  </g>
                ))}
              </g>
            ))}
            <path
              d={`M447 ${y - 15}v30m6 0v-30`}
              stroke="#583315"
              strokeWidth="2"
            />
          </g>
        ))}
        {seq(26).map((i) => {
          const [x, y] = xy(i),
            n = Math.abs(p[i]),
            hot = sel === i || hint.some((m) => m.a === i);
          return (
            <g
              key={i}
              style={{
                cursor:
                  dest(i) || legal.some((m) => m.a === i)
                    ? "pointer"
                    : "default",
              }}
            >
              {i > 0 && i < 25 && (
                <>
                  <text
                    x={x}
                    y={y < 340 ? 21 : 671}
                    fill="#f3d9bb"
                    fontSize="16"
                  >
                    {point(i, view)}
                  </text>
                  <rect
                    x={x - 33}
                    y={y < 340 ? 30 : 340}
                    width="66"
                    height="310"
                    fill="transparent"
                  />
                </>
              )}
              {seq(Math.min(5, n)).map((k) => {
                const [u, v] = xy(i, k);
                return (
                  <g
                    key={k}
                    data-top={k === Math.min(n, 5) - 1 ? i : undefined}
                    transform={`translate(${u} ${v}) scale(${i === 0 || i === 25 ? 0.66 : 1})`}
                  >
                    <use href={"#chip" + Math.sign(p[i])} />
                    {k === 4 && n > 5 && (
                      <text
                        y="7"
                        fontSize="21"
                        fill={p[i] > 0 ? "black" : "white"}
                      >
                        {n}
                      </text>
                    )}
                    {hot && k === Math.min(n, 5) - 1 && (
                      <circle
                        r="29"
                        stroke="#19ffb9"
                        strokeWidth="5"
                        fill="#00ffa322"
                      />
                    )}
                  </g>
                );
              })}
              {dest(i) && (
                <circle
                  cx={x}
                  cy={xy(i, Math.min(4, p[i] * s > 0 ? n : 0))[1]}
                  className="landing"
                  r="16"
                  stroke="white"
                  strokeWidth="3"
                  fill="#00b983"
                />
              )}
            </g>
          );
        })}
        {[1, -1].map((t) => (
          <g key={t} transform={`translate(450 ${t === view ? 658 : 22})`}>
            <circle
              r="17"
              fill={
                dest(-1) && s === t
                  ? "#00ce94"
                  : t === view
                    ? "#fff0ce"
                    : "#161311"
              }
            />
            <text y="6" fill={t === view ? "#281a13" : "white"} fontSize="17">
              {off(p, t)}{" "}
            </text>
          </g>
        ))}
        {hint.map(({ a, b }, k) => {
          const [x, y] = pos(a),
            [u, v] = pos(b);
          return (
            <path
              key={k}
              d={`M${x} ${y}Q${(x + u) / 2} ${(y + v) / 2 + (y < 340 ? 42 : -42)} ${u} ${v}`}
              stroke="#00ffc3"
              strokeWidth="7"
              fill="none"
              className="guide"
              markerEnd="url(#arrow)"
            />
          );
        })}
        <use
          ref={ghost}
          href={"#chip" + s}
          style={{ display: "none", pointerEvents: "none" }}
        />
      </svg>
      <div className={"dice " + (rolling ? "roll" : "")}>
        {roll.slice(0, 2).map((d, i) => (
          <Die
            cube
            key={i}
            n={d}
            used={
              left.filter((x) => x === d).length <=
              roll.slice(0, i).filter((x) => x === d).length
            }
          />
        ))}
      </div>
    </div>
  );
}
