import type { Art, CaseFinish } from "@/lib/catalog";

// Draws a placeholder watch with painted-dial art, so the shop looks finished
// before real product photos exist. Replace with <img> once you shoot them.

const CASES: Record<CaseFinish, { body: string; edge: string; strap: string; strapEdge: string }> = {
  steel: { body: "#d9dcdf", edge: "#9aa0a6", strap: "#b9bec3", strapEdge: "#8d9399" },
  gold: { body: "#e6c77f", edge: "#b08d42", strap: "#7a4a2b", strapEdge: "#5a3420" },
  black: { body: "#2a2a2c", edge: "#0f0f10", strap: "#1d1d1f", strapEdge: "#000" },
};

interface Props {
  art: Art;
  finish?: CaseFinish;
  /** Unique per page, so SVG ids don't collide. */
  id: string;
  label: string;
  className?: string;
}

export function WatchArt({ art, finish = "steel", id, label, className }: Props) {
  const c = CASES[finish];
  const uid = `w-${id}`.replace(/[^a-zA-Z0-9-]/g, "");
  return (
    <svg className={className} viewBox="0 0 200 280" role="img" aria-label={label}>
      <defs>
        <clipPath id={`${uid}-dial`}>
          <circle cx="100" cy="140" r="52" />
        </clipPath>
        <radialGradient id={`${uid}-glass`} cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="45%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {finish === "steel" ? (
        <>
          <rect x="70" y="0" width="60" height="96" rx="6" fill={c.strap} stroke={c.strapEdge} />
          <rect x="70" y="184" width="60" height="96" rx="6" fill={c.strap} stroke={c.strapEdge} />
          {Array.from({ length: 18 }, (_, i) => {
            const y = i < 9 ? 6 + i * 10 : 192 + (i - 9) * 10;
            return <line key={i} x1="72" x2="128" y1={y} y2={y} stroke={c.strapEdge} strokeOpacity="0.35" />;
          })}
        </>
      ) : (
        <>
          <rect x="72" y="0" width="56" height="96" rx="8" fill={c.strap} stroke={c.strapEdge} />
          <rect x="72" y="184" width="56" height="96" rx="8" fill={c.strap} stroke={c.strapEdge} />
          <rect x="94" y="228" width="12" height="44" rx="6" fill="none" stroke={c.strapEdge} strokeOpacity="0.6" />
        </>
      )}
      <rect x="160" y="132" width="12" height="16" rx="3" fill={c.body} stroke={c.edge} />
      <circle cx="100" cy="140" r="66" fill={c.body} stroke={c.edge} strokeWidth="2" />
      <circle cx="100" cy="140" r="58" fill={c.edge} opacity="0.35" />
      <g clipPath={`url(#${uid}-dial)`}>
        <Dial art={art} uid={uid} />
      </g>
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6;
        const long = i % 3 === 0;
        const r1 = long ? 43 : 46;
        return (
          <line
            key={i}
            x1={r2(100 + Math.sin(a) * r1)}
            y1={r2(140 - Math.cos(a) * r1)}
            x2={r2(100 + Math.sin(a) * 50)}
            y2={r2(140 - Math.cos(a) * 50)}
            stroke="#fff"
            strokeOpacity="0.85"
            strokeWidth={long ? 2.4 : 1.2}
            strokeLinecap="round"
          />
        );
      })}
      {/* Hands at 10:10 */}
      <line x1="100" y1="140" x2="77" y2="127" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" />
      <line x1="100" y1="140" x2="135" y2="120" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <line x1="100" y1="148" x2="100" y2="98" stroke={art.colors[1]} strokeWidth="1" strokeLinecap="round" />
      <circle cx="100" cy="140" r="3.5" fill="#fff" stroke={c.edge} />
      <circle cx="100" cy="140" r="58" fill={`url(#${uid}-glass)`} />
    </svg>
  );
}

// Rounded, so server and browser print identical SVG numbers (no hydration mismatch).
const r2 = (n: number) => Math.round(n * 100) / 100;

// A small seeded random, so the same design always draws the same way.
function rng(seed: number) {
  return () => {
    seed = (seed * 9301 + 49297) % 233280;
    return r2(seed / 233280);
  };
}

function Dial({ art, uid }: { art: Art; uid: string }) {
  const [hi, mid, bg] = art.colors;
  const seed = [...uid].reduce((n, ch) => n + ch.charCodeAt(0), 0);
  const rand = rng(seed);
  switch (art.pattern) {
    case "waves":
      return (
        <>
          <rect x="40" y="80" width="120" height="120" fill={bg} />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <path
              key={i}
              d={`M40 ${110 + i * 15} q15 -12 30 0 t30 0 t30 0 t30 0 V200 H40 Z`}
              fill={i % 2 ? mid : hi}
              opacity={0.25 + i * 0.12}
            />
          ))}
        </>
      );
    case "cosmos":
      return (
        <>
          <rect x="40" y="80" width="120" height="120" fill={bg} />
          <circle cx="70" cy="110" r="50" fill={mid} opacity="0.35" />
          {Array.from({ length: 40 }, (_, i) => (
            <circle key={i} cx={40 + rand() * 120} cy={80 + rand() * 120} r={rand() * 1.2 + 0.3} fill="#fff" opacity={0.5 + rand() * 0.5} />
          ))}
          <circle cx="124" cy="160" r="12" fill={hi} />
          <ellipse cx="124" cy="160" rx="21" ry="5" fill="none" stroke={hi} strokeWidth="1.5" transform="rotate(-20 124 160)" />
        </>
      );
    case "botanical":
      return (
        <>
          <rect x="40" y="80" width="120" height="120" fill={bg} />
          {Array.from({ length: 9 }, (_, i) => {
            const x = 50 + rand() * 100;
            const y = 90 + rand() * 100;
            const r = rand() * 360;
            return (
              <g key={i} transform={`rotate(${r} ${x} ${y})`}>
                <ellipse cx={x} cy={y} rx="8" ry="24" fill={i % 2 ? hi : mid} opacity="0.9" />
                <line x1={x} y1={y - 24} x2={x} y2={y + 24} stroke={bg} strokeWidth="0.8" opacity="0.6" />
              </g>
            );
          })}
        </>
      );
    case "sunset":
      return (
        <>
          <rect x="40" y="80" width="120" height="120" fill={hi} />
          <rect x="40" y="120" width="120" height="80" fill={mid} opacity="0.55" />
          <circle cx="100" cy="128" r="16" fill="#fff6dc" opacity="0.9" />
          <path d="M40 150 Q75 128 105 148 T160 142 V200 H40 Z" fill={mid} />
          <path d="M40 166 Q80 148 120 168 T160 160 V200 H40 Z" fill={bg} opacity="0.75" />
          <path d="M40 182 Q90 168 160 184 V200 H40 Z" fill={bg} />
        </>
      );
    case "koi":
      return (
        <>
          <rect x="40" y="80" width="120" height="120" fill={bg} />
          <circle cx="100" cy="140" r="40" fill="none" stroke={hi} strokeOpacity="0.15" strokeWidth="6" />
          {[0, 180].map((rot) => (
            <g key={rot} transform={`rotate(${rot + 20} 100 140)`}>
              <ellipse cx="100" cy="108" rx="15" ry="7" fill={hi} />
              <ellipse cx="96" cy="108" rx="6" ry="4" fill={mid} />
              <path d="M84 108 l-10 -7 l3 7 l-3 7 Z" fill={mid} />
            </g>
          ))}
        </>
      );
    case "marble":
      return (
        <>
          <rect x="40" y="80" width="120" height="120" fill={hi} />
          {Array.from({ length: 7 }, (_, i) => (
            <path
              key={i}
              d={`M30 ${95 + i * 16} C70 ${70 + i * 18 + rand() * 30}, 110 ${110 + i * 12 - rand() * 30}, 170 ${90 + i * 17}`}
              fill="none"
              stroke={i % 3 === 0 ? bg : mid}
              strokeWidth={1 + rand() * 3}
              opacity="0.8"
            />
          ))}
        </>
      );
    case "mosaic":
      return (
        <>
          <rect x="40" y="80" width="120" height="120" fill={hi} />
          {Array.from({ length: 36 }, (_, i) => {
            const x = 40 + (i % 6) * 20;
            const y = 80 + Math.floor(i / 6) * 20;
            const fill = [hi, mid, bg][Math.floor(rand() * 3)];
            return rand() > 0.5 ? (
              <path key={i} d={`M${x} ${y} h20 v20 Z`} fill={fill} />
            ) : (
              <path key={i} d={`M${x} ${y + 20} h20 v-20 Z`} fill={fill} />
            );
          })}
        </>
      );
  }
}
