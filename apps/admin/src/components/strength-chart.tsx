import { formatNumber } from './aggregate-charts';

export type StrengthDot = { id: string; day: string; value: number; kind: 'r28' | 'r7' | 'pred'; bad?: boolean; label: string };

const W = 720;
const H = 300;
const P = { l: 44, r: 16, t: 16, b: 36 };

/**
 * 28-day set results over time for one concrete class, with the characteristic
 * strength (fck) and the fck + 4 reference line, 7-day results and predictions.
 */
export function StrengthChart({ dots, fck, locale, title, legend }: { dots: StrengthDot[]; fck: number | null; locale: string; title: string; legend: { r28: string; r7: string; pred: string; fck: string } }) {
  if (dots.length === 0) return null;
  const days = dots.map((d) => Date.parse(`${d.day}T12:00:00Z`));
  let lo = Math.min(...days);
  let hi = Math.max(...days);
  if (hi - lo < 7 * 86_400_000) {
    lo -= 3 * 86_400_000;
    hi += 3 * 86_400_000;
  }
  const values = [...dots.map((d) => d.value), ...(fck !== null ? [fck, fck + 4] : [])];
  const vMin = Math.max(0, Math.floor((Math.min(...values) - 5) / 5) * 5);
  const vMax = Math.ceil((Math.max(...values) + 5) / 5) * 5;
  const x = (iso: string) => P.l + ((Date.parse(`${iso}T12:00:00Z`) - lo) / (hi - lo || 1)) * (W - P.l - P.r);
  const y = (v: number) => P.t + (1 - (v - vMin) / (vMax - vMin || 1)) * (H - P.t - P.b);
  const ticks = Array.from({ length: 5 }, (_, i) => vMin + ((vMax - vMin) * i) / 4);
  const r28 = dots.filter((d) => d.kind === 'r28').sort((a, b) => a.day.localeCompare(b.day));
  const dateTicks = Array.from({ length: 5 }, (_, i) => new Date(lo + ((hi - lo) * i) / 4).toISOString().slice(0, 10));

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} className="h-auto w-full">
        {ticks.map((v) => (
          <g key={v}>
            <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} className="stroke-concrete-200" />
            <text x={P.l - 8} y={y(v) + 4} textAnchor="end" className="fill-concrete-500 text-[11px]">
              {formatNumber(v, locale, 0)}
            </text>
          </g>
        ))}
        {dateTicks.map((d) => (
          <text key={d} x={x(d)} y={H - 12} textAnchor="middle" className="fill-concrete-500 text-[10px]">
            {new Date(`${d}T12:00:00Z`).toLocaleDateString(locale === 'en' ? 'en-GB' : 'tr-TR', { day: '2-digit', month: '2-digit' })}
          </text>
        ))}
        <text x={10} y={P.t + 4} className="fill-concrete-400 text-[10px]">
          MPa
        </text>
        {fck !== null ? (
          <>
            <line x1={P.l} x2={W - P.r} y1={y(fck)} y2={y(fck)} className="stroke-red-500" strokeWidth={1.5} strokeDasharray="6 4" />
            <line x1={P.l} x2={W - P.r} y1={y(fck + 4)} y2={y(fck + 4)} className="stroke-amber-500" strokeWidth={1} strokeDasharray="2 4" />
          </>
        ) : null}
        {r28.length > 1 ? (
          <path d={r28.map((d, i) => `${i ? 'L' : 'M'} ${x(d.day)},${y(d.value)}`).join(' ')} fill="none" className="stroke-accent-500/40" strokeWidth={1.5} />
        ) : null}
        {dots.map((d) => (
          <g key={`${d.kind}-${d.id}`}>
            {d.kind === 'pred' ? (
              <circle cx={x(d.day)} cy={y(d.value)} r={5} fill="none" className={d.bad ? 'stroke-red-500' : 'stroke-accent-600'} strokeWidth={2} strokeDasharray="2 2">
                <title>{d.label}</title>
              </circle>
            ) : (
              <circle
                cx={x(d.day)}
                cy={y(d.value)}
                r={d.kind === 'r28' ? 4.5 : 3}
                className={d.kind === 'r7' ? 'fill-concrete-400' : d.bad ? 'fill-red-500 stroke-white' : 'fill-accent-500 stroke-white'}
                strokeWidth={1.5}
              >
                <title>{d.label}</title>
              </circle>
            )}
          </g>
        ))}
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-concrete-600">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-accent-500" /> {legend.r28}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-concrete-400" /> {legend.r7}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full border-2 border-dashed border-accent-600" /> {legend.pred}
        </span>
        {fck !== null ? (
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-5 border-t-2 border-dashed border-red-500" /> {legend.fck}
          </span>
        ) : null}
      </figcaption>
    </figure>
  );
}
