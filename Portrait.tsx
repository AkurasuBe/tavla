export function Portrait({ id }: { id: number }) {
  const woman = [1, 3, 5, 9].includes(id);
  const hair = [
    "#342021",
    "#4c2924",
    "#251b1b",
    "#201921",
    "#acaaa0",
    "#813724",
    "#372722",
    "#302423",
    "#dad6bd",
    "#241e25",
  ][id];
  const skin = [
    "#d58b59",
    "#f5bd8e",
    "#bf7048",
    "#e5a078",
    "#cf885a",
    "#f9be93",
    "#e4a77b",
    "#bd754e",
    "#d69464",
    "#edaf80",
  ][id];
  const shirt = [
    "#307069",
    "#925042",
    "#923633",
    "#365177",
    "#385155",
    "#7a3a4b",
    "#365366",
    "#324043",
    "#683838",
    "#124e41",
  ][id];
  return (
    <svg viewBox="0 0 100 100" className="portrait" aria-label="Portrait">
      <rect
        width="100"
        height="100"
        fill={
          [
            "#dfb47b",
            "#85b6a4",
            "#d99767",
            "#99c5c6",
            "#b0aa81",
            "#d8a585",
            "#b2b4c6",
            "#bd9e82",
            "#90afa2",
            "#e1b466",
          ][id]
        }
      />
      {woman && (
        <path d="M17 85Q14 65 21 35C22 -4 79 -4 80 37L86 85" fill={hair} />
      )}
      <path d="M6 105Q8 79 38 76H62Q92 79 94 105" fill={shirt} />
      <path d="M40 60V78Q50 94 60 78V60" fill={skin} />
      <path d="M40 62H60V74L43 79Z" fill="#6a301c55" />
      {[25, 75].map((x) => (
        <ellipse key={x} cx={x} cy="49" rx="6" ry="8" fill={skin} />
      ))}
      <path d="M25 35Q25 12 50 12T75 35L72 58Q65 75 50 75T28 58Z" fill={skin} />
      <path
        d={
          id % 3 === 0
            ? "M24 50Q10 10 42 9Q83 -3 76 48L66 25Q38 36 30 29Z"
            : id % 3 === 1
              ? "M24 47Q13 4 52 9Q83 10 76 48L67 30L42 20Q42 30 29 35Z"
              : "M24 47Q15 20 24 21L21 11Q28 15 50 7Q82 4 76 48L66 26L35 28Z"
        }
        fill={hair}
      />
      {[39, 61].map((x) => (
        <g key={x}>
          <path
            d={`M${x - 6} 40q6 -4 12 0`}
            stroke={hair}
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
          />
          <ellipse cx={x} cy="47" rx="2.4" ry="3" fill="#231d1d" />
          <circle cx={x + 0.7} cy="46" r=".8" fill="white" />
        </g>
      ))}
      <path
        d="M49 46L46 55L52 56"
        stroke="#984d37"
        strokeWidth="1.5"
        fill="none"
      />
      {[2, 4, 7, 8].includes(id) && (
        <path
          d="M26 48Q40 70 50 58Q65 65 74 48Q73 76 50 78Q26 75 26 48"
          fill={hair}
        />
      )}
      <path
        d="M43 62Q50 68 57 62"
        fill="none"
        stroke={woman ? "#ac3b38" : "#672b22"}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {[0, 4, 8].includes(id) && (
        <path d="M35 64Q41 55 50 58Q59 55 65 64L50 61Z" fill={hair} />
      )}
      {[1, 6, 8].includes(id) && (
        <path
          d="M29 43h19q0 12 -10 12t-9 -12M52 43h19q0 12 -10 12t-9 -12M48 46h4"
          fill="#fff2"
          stroke="#302829"
          strokeWidth="2"
        />
      )}
      {woman &&
        [23, 77].map((x) => (
          <circle key={x} fill="#ffe392" cx={x} cy="57" r="3" />
        ))}
      {id === 9 && (
        <path
          d="M30 22L25 6L41 14L50 2L59 14L75 6L70 22Z"
          fill="#ffda75"
          stroke="#a57728"
        />
      )}
    </svg>
  );
}
