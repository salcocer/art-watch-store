import type { Art, CaseFinish } from "@/lib/catalog";

// Draws a placeholder watch with painted-dial art, so every image slot looks
// finished before real photos exist. Real photos replace it (see Media).

const CASES: Record<CaseFinish, { body: string; edge: string; strap: string; strapEdge: string }> = {
  steel: { body: "#dfe2e5", edge: "#9aa0a6", strap: "#c3c8cd", strapEdge: "#8d9399" },
  gold: { body: "#e9cd86", edge: "#b08d42", strap: "#d9b768", strapEdge: "#a8843b" },
  black: { body: "#2c2c2e", edge: "#0f0f10", strap: "#1d1d1f", strapEdge: "#000" },
  white: { body: "#f4f4f2", edge: "#c9c9c4", strap: "#ededea", strapEdge: "#c4c4bf" },
};

// Rounded so server and browser print identical numbers (no hydration mismatch).
const r2 = (n: number) => Math.round(n * 100) / 100;

function rng(seed: number) {
  return () => {
    seed = (seed * 9301 + 49297) % 233280;
    return r2(seed / 233280);
  };
}

interface Props {
  art: Art;
  /** Unique per page, so SVG ids don't collide. */
  id: string;
  label: string;
  className?: string;
}

export function WatchArt({ art, id, label, className }: Props) {
  const finish = art.finish ?? "steel";
  const c = CASES[finish];
  const uid = `w-${id}`.replace(/[^a-zA-Z0-9-]/g, "");
  const octagon = art.shape === "octagon";
  const caseOutline = octagon ? octagonPath(100, 140, 70) : undefined;

  return (
    <svg className={className} viewBox="0 0 200 280" role="img" aria-label={label || undefined} aria-hidden={label ? undefined : true}>
      <defs>
        <clipPath id={`${uid}-dial`}>
          {octagon ? <path d={octagonPath(100, 140, 50)} /> : <circle cx="100" cy="140" r="52" />}
        </clipPath>
        <linearGradient id={`${uid}-metal`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.18" />
        </linearGradient>
        <radialGradient id={`${uid}-glass`} cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="45%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Bracelet */}
      <path d="M68 0 H132 L128 84 H72 Z" fill={c.strap} stroke={c.strapEdge} />
      <path d="M72 196 H128 L132 280 H68 Z" fill={c.strap} stroke={c.strapEdge} />
      {Array.from({ length: 14 }, (_, i) => {
        const y = i < 7 ? 8 + i * 11 : 204 + (i - 7) * 11;
        return <line key={i} x1="70" x2="130" y1={y} y2={y} stroke={c.strapEdge} strokeOpacity="0.4" />;
      })}

      {/* Case */}
      <rect x="166" y="131" width="12" height="18" rx="3" fill={c.body} stroke={c.edge} />
      {octagon ? (
        <>
          <path d={caseOutline} fill={c.body} stroke={c.edge} strokeWidth="2" />
          <path d={octagonPath(100, 140, 58)} fill={c.edge} opacity="0.3" />
        </>
      ) : (
        <>
          <circle cx="100" cy="140" r="68" fill={c.body} stroke={c.edge} strokeWidth="2" />
          <circle cx="100" cy="140" r="59" fill={c.edge} opacity="0.3" />
        </>
      )}
      {octagon ? <path d={caseOutline} fill={`url(#${uid}-metal)`} /> : <circle cx="100" cy="140" r="68" fill={`url(#${uid}-metal)`} />}

      <g clipPath={`url(#${uid}-dial)`}>
        <Dial art={art} uid={uid} />
      </g>

      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6;
        const long = i % 3 === 0;
        const r1 = long ? 42 : 46;
        return (
          <line
            key={i}
            x1={r2(100 + Math.sin(a) * r1)}
            y1={r2(140 - Math.cos(a) * r1)}
            x2={r2(100 + Math.sin(a) * 50)}
            y2={r2(140 - Math.cos(a) * 50)}
            stroke="#fff"
            strokeOpacity="0.9"
            strokeWidth={long ? 2.6 : 1.2}
            strokeLinecap="round"
          />
        );
      })}
      {/* Hands at 10:10 */}
      <line x1="100" y1="140" x2="77" y2="127" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" />
      <line x1="100" y1="140" x2="135" y2="120" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <line x1="100" y1="148" x2="100" y2="98" stroke={art.colors[1]} strokeWidth="1" strokeLinecap="round" />
      <circle cx="100" cy="140" r="3.5" fill="#fff" stroke={c.edge} />
      {octagon ? (
        <path d={octagonPath(100, 140, 58)} fill={`url(#${uid}-glass)`} />
      ) : (
        <circle cx="100" cy="140" r="59" fill={`url(#${uid}-glass)`} />
      )}
    </svg>
  );
}

function octagonPath(cx: number, cy: number, r: number) {
  const pts = Array.from({ length: 8 }, (_, i) => {
    const a = Math.PI / 8 + (i * Math.PI) / 4;
    return `${r2(cx + Math.cos(a) * r)} ${r2(cy + Math.sin(a) * r)}`;
  });
  return `M${pts.join(" L")} Z`;
}

function Dial({ art, uid }: { art: Art; uid: string }) {
  const [hi, mid, bg] = art.colors;
  const rand = rng([...uid].reduce((n, ch) => n + ch.charCodeAt(0), 0));
  const box = <rect x="40" y="80" width="120" height="120" fill={bg} />;

  switch (art.pattern) {
    case "speedlines":
      return (
        <>
          {box}
          {Array.from({ length: 28 }, (_, i) => {
            const a = (i / 28) * Math.PI * 2 + rand() * 0.1;
            const w = 0.03 + rand() * 0.05;
            return (
              <path
                key={i}
                d={`M100 140 L${r2(100 + Math.cos(a) * 90)} ${r2(140 + Math.sin(a) * 90)} L${r2(100 + Math.cos(a + w) * 90)} ${r2(140 + Math.sin(a + w) * 90)} Z`}
                fill={i % 3 ? mid : hi}
                opacity={0.55 + rand() * 0.4}
              />
            );
          })}
          <circle cx="100" cy="140" r="16" fill={hi} />
          <path d="M108 104 L92 138 H104 L94 172 L118 128 H105 L114 104 Z" fill="#fff" opacity="0.95" />
        </>
      );
    case "sakura":
      return (
        <>
          {box}
          <path d="M40 186 Q80 150 104 158 T160 120" fill="none" stroke={bg === "#fff6e0" ? "#7a5a48" : "#6b3a50"} strokeWidth="3" opacity="0.7" />
          {Array.from({ length: 16 }, (_, i) => {
            const x = r2(46 + rand() * 108);
            const y = r2(86 + rand() * 108);
            const s = r2(3 + rand() * 4);
            return (
              <g key={i} transform={`translate(${x} ${y}) rotate(${Math.round(rand() * 72)})`}>
                {[0, 72, 144, 216, 288].map((r) => (
                  <ellipse key={r} cx="0" cy={-s} rx={r2(s * 0.6)} ry={s} fill={i % 2 ? hi : mid} transform={`rotate(${r})`} />
                ))}
                <circle r={r2(s * 0.35)} fill="#fff" />
              </g>
            );
          })}
        </>
      );
    case "mecha":
      return (
        <>
          {box}
          {Array.from({ length: 7 }, (_, i) => (
            <line key={`v${i}`} x1={40 + i * 20} y1="80" x2={40 + i * 20} y2="200" stroke={mid} strokeOpacity="0.5" />
          ))}
          {Array.from({ length: 7 }, (_, i) => (
            <line key={`h${i}`} x1="40" y1={80 + i * 20} x2="160" y2={80 + i * 20} stroke={mid} strokeOpacity="0.5" />
          ))}
          <path d="M60 120 L84 104 H116 L140 120 L132 168 H68 Z" fill={mid} opacity="0.9" />
          <path d="M76 128 H124 L118 150 H82 Z" fill={hi} opacity="0.95" />
          {[70, 130].map((x) => (
            <circle key={x} cx={x} cy="176" r="3" fill={hi} />
          ))}
        </>
      );
    case "kawaii":
      return (
        <>
          {box}
          {Array.from({ length: 10 }, (_, i) => {
            const x = r2(48 + rand() * 104);
            const y = r2(88 + rand() * 104);
            return i % 2 ? (
              <path key={i} d={`M${x} ${y + 3} l-4 -4 a2.6 2.6 0 0 1 4 -3 a2.6 2.6 0 0 1 4 3 Z`} fill={mid} />
            ) : (
              <path key={i} d={`M${x} ${y - 4} l1.2 2.8 3 .3 -2.3 2 .7 3 -2.6 -1.6 -2.6 1.6 .7 -3 -2.3 -2 3 -.3 Z`} fill={hi} />
            );
          })}
          <ellipse cx="100" cy="150" rx="26" ry="20" fill="#fff" />
          <circle cx="91" cy="147" r="2.4" fill="#333" />
          <circle cx="109" cy="147" r="2.4" fill="#333" />
          <path d="M96 154 q4 4 8 0" stroke="#333" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <ellipse cx="85" cy="154" rx="4" ry="2.4" fill={mid} opacity="0.8" />
          <ellipse cx="115" cy="154" rx="4" ry="2.4" fill={mid} opacity="0.8" />
        </>
      );
    case "enso":
      return (
        <>
          {box}
          <path
            d="M128 112 A34 34 0 1 0 134 146"
            fill="none"
            stroke={hi}
            strokeWidth="7"
            strokeLinecap="round"
            opacity="0.92"
          />
          <path d="M128 112 A34 34 0 1 0 134 146" fill="none" stroke={mid} strokeWidth="1.5" opacity="0.6" transform="translate(2 2)" />
        </>
      );
    case "waves":
      return (
        <>
          {box}
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <path key={i} d={`M40 ${110 + i * 15} q15 -12 30 0 t30 0 t30 0 t30 0 V200 H40 Z`} fill={i % 2 ? mid : hi} opacity={0.25 + i * 0.12} />
          ))}
        </>
      );
    case "cosmos":
      return (
        <>
          {box}
          <circle cx="70" cy="110" r="50" fill={mid} opacity="0.35" />
          {Array.from({ length: 40 }, (_, i) => (
            <circle key={i} cx={r2(40 + rand() * 120)} cy={r2(80 + rand() * 120)} r={r2(rand() * 1.2 + 0.3)} fill="#fff" opacity={r2(0.5 + rand() * 0.5)} />
          ))}
          {Array.from({ length: 5 }, (_, i) => {
            const x = r2(60 + rand() * 80);
            const y = r2(100 + rand() * 60);
            return <circle key={`b${i}`} cx={x} cy={y} r={r2(6 + rand() * 8)} fill={i % 2 ? hi : mid} opacity="0.75" />;
          })}
        </>
      );
  }
}

/** A placeholder strap or watch case, for accessories. */
export function AccessoryArt({ art, kind, className, label }: { art: Art; kind: "strap" | "storage"; className?: string; label: string }) {
  const [main, edge] = art.colors;
  if (kind === "strap") {
    return (
      <svg className={className} viewBox="0 0 200 280" role="img" aria-label={label || undefined} aria-hidden={label ? undefined : true}>
        <rect x="78" y="6" width="44" height="122" rx="10" fill={main} stroke={edge} />
        <rect x="78" y="152" width="44" height="122" rx="10" fill={main} stroke={edge} />
        <rect x="74" y="126" width="52" height="28" rx="6" fill="none" stroke="#9aa0a6" strokeWidth="4" />
        {Array.from({ length: 6 }, (_, i) => (
          <circle key={i} cx="100" cy={174 + i * 15} r="3" fill={edge} />
        ))}
      </svg>
    );
  }
  return (
    <svg className={className} viewBox="0 0 280 200" role="img" aria-label={label || undefined} aria-hidden={label ? undefined : true}>
      <rect x="20" y="70" width="240" height="110" rx="10" fill={main} stroke={edge} />
      <path d="M20 80 Q20 40 60 40 H220 Q260 40 260 80 Z" fill={edge} />
      <rect x="40" y="96" width="200" height="64" rx="6" fill="#f9f4e4" opacity="0.9" />
      {[0, 1, 2].map((i) => (
        <ellipse key={i} cx={80 + i * 60} cy="128" rx="20" ry="16" fill="#e8e1cc" />
      ))}
      <rect x="128" y="62" width="24" height="12" rx="3" fill="#d4af37" />
    </svg>
  );
}
