import { cx } from './ui';

/** "0.063" -> "0,063" in Turkish, "0.063" in English. */
export function formatSize(sizeMm: number, locale: string): string {
  return sizeMm.toLocaleString(locale === 'en' ? 'en-US' : 'tr-TR', { maximumFractionDigits: 3 });
}

export function formatNumber(value: number | null | undefined, locale: string, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return value.toLocaleString(locale === 'en' ? 'en-US' : 'tr-TR', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

export type GradingSeries = { id: string; label: string; points: { sizeMm: number; passingPct: number }[]; highlight?: boolean };
export type EnvelopePoint = { sizeMm: number; min: number | null; max: number | null };

const W = 640;
const H = 300;
const PAD = { left: 44, right: 16, top: 16, bottom: 40 };

/**
 * Grading curve: logarithmic sieve axis, % passing 0-100, the user's limit
 * envelope as a band and each test as a line (the highlighted one on top).
 */
export function GradingChart({
  sieves,
  series,
  envelope,
  reference = [],
  legend,
  locale,
  title,
  className,
}: {
  sieves: number[];
  series: GradingSeries[];
  /** The user's own limits (green band). */
  envelope: EnvelopePoint[];
  /** Standard reference limits (blue band). */
  reference?: EnvelopePoint[];
  legend?: { own: string; reference: string; latest: string; earlier?: string };
  locale: string;
  title: string;
  className?: string;
}) {
  const sizes = [...new Set([...sieves, ...envelope.map((e) => e.sizeMm), ...reference.map((e) => e.sizeMm)])].filter((s) => s > 0).sort((a, b) => a - b);
  if (sizes.length < 2) return null;
  const lo = Math.log10(sizes[0]!);
  const hi = Math.log10(sizes[sizes.length - 1]!);
  const x = (s: number) => PAD.left + ((Math.log10(s) - lo) / (hi - lo || 1)) * (W - PAD.left - PAD.right);
  const y = (p: number) => PAD.top + (1 - p / 100) * (H - PAD.top - PAD.bottom);

  const line = (pts: { sizeMm: number; v: number }[]) =>
    pts
      .sort((a, b) => a.sizeMm - b.sizeMm)
      .map((p, i) => `${i ? 'L' : 'M'} ${x(p.sizeMm)},${y(p.v)}`)
      .join(' ');
  const shape = (rows: EnvelopePoint[]) => {
    const env = rows.filter((e) => e.min !== null || e.max !== null).sort((a, b) => a.sizeMm - b.sizeMm);
    const band = env.filter((e) => e.min !== null && e.max !== null);
    return {
      env,
      band:
        band.length >= 2
          ? `M ${band.map((e) => `${x(e.sizeMm)},${y(e.max!)}`).join(' L ')} L ${[...band]
              .reverse()
              .map((e) => `${x(e.sizeMm)},${y(e.min!)}`)
              .join(' L ')} Z`
          : null,
      min: line(env.filter((e) => e.min !== null).map((e) => ({ sizeMm: e.sizeMm, v: e.min! }))),
      max: line(env.filter((e) => e.max !== null).map((e) => ({ sizeMm: e.sizeMm, v: e.max! }))),
    };
  };
  const ownShape = shape(envelope);
  const refShape = shape(reference);
  const env = [...ownShape.env, ...refShape.env];
  const ordered = [...series].sort((a, b) => Number(Boolean(a.highlight)) - Number(Boolean(b.highlight)));

  return (
    <figure className={cx('w-full', className)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} className="h-auto w-full">
        {[0, 20, 40, 60, 80, 100].map((p) => (
          <g key={p}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(p)} y2={y(p)} className="stroke-concrete-200" strokeWidth={1} />
            <text x={PAD.left - 8} y={y(p) + 4} textAnchor="end" className="fill-concrete-500 text-[11px]">
              {p}
            </text>
          </g>
        ))}
        {sizes.map((s) => (
          <g key={s}>
            <line x1={x(s)} x2={x(s)} y1={PAD.top} y2={H - PAD.bottom} className="stroke-concrete-200" strokeWidth={1} strokeDasharray="2 3" />
            <text x={x(s)} y={H - PAD.bottom + 16} textAnchor="middle" className="fill-concrete-500 text-[10px]">
              {formatSize(s, locale)}
            </text>
          </g>
        ))}
        <text x={(W + PAD.left) / 2} y={H - 4} textAnchor="middle" className="fill-concrete-400 text-[10px]">
          mm
        </text>
        <text x={12} y={PAD.top + 4} className="fill-concrete-400 text-[10px]">
          %
        </text>

        {refShape.band ? <path d={refShape.band} className="fill-sky-400/15" /> : null}
        {refShape.min ? <path d={refShape.min} fill="none" className="stroke-sky-600" strokeWidth={1.5} strokeDasharray="2 3" /> : null}
        {refShape.max ? <path d={refShape.max} fill="none" className="stroke-sky-600" strokeWidth={1.5} strokeDasharray="2 3" /> : null}
        {ownShape.band ? <path d={ownShape.band} className="fill-lime-400/20" /> : null}
        {ownShape.min ? <path d={ownShape.min} fill="none" className="stroke-lime-600" strokeWidth={1.5} strokeDasharray="6 4" /> : null}
        {ownShape.max ? <path d={ownShape.max} fill="none" className="stroke-lime-600" strokeWidth={1.5} strokeDasharray="6 4" /> : null}

        {ordered.map((s) => {
          const d = line(s.points.map((p) => ({ sizeMm: p.sizeMm, v: p.passingPct })));
          return (
            <g key={s.id}>
              <path
                d={d}
                fill="none"
                className={s.highlight ? 'stroke-accent-500' : 'stroke-graphite-400/50'}
                strokeWidth={s.highlight ? 2.5 : 1.5}
                strokeLinejoin="round"
              />
              {s.highlight
                ? s.points.map((p) => {
                    const out = env.some(
                      (e) => e.sizeMm === p.sizeMm && ((e.min !== null && p.passingPct < e.min) || (e.max !== null && p.passingPct > e.max)),
                    );
                    return (
                      <circle
                        key={p.sizeMm}
                        cx={x(p.sizeMm)}
                        cy={y(p.passingPct)}
                        r={out ? 5 : 3.5}
                        className={out ? 'fill-red-500 stroke-white' : 'fill-accent-500 stroke-white'}
                        strokeWidth={1.5}
                      >
                        <title>{`${formatSize(p.sizeMm, locale)} mm: %${formatNumber(p.passingPct, locale)}`}</title>
                      </circle>
                    );
                  })
                : null}
            </g>
          );
        })}
      </svg>
      {legend ? (
        <figcaption className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-concrete-600">
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-5 rounded bg-accent-500" aria-hidden="true" /> {legend.latest}
          </span>
          {legend.earlier && series.length > 1 ? (
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-5 rounded bg-graphite-400/50" aria-hidden="true" /> {legend.earlier}
            </span>
          ) : null}
          {refShape.env.length ? (
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-5 rounded-sm border border-dashed border-sky-600 bg-sky-400/15" aria-hidden="true" /> {legend.reference}
            </span>
          ) : null}
          {ownShape.env.length ? (
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-5 rounded-sm border border-dashed border-lime-600 bg-lime-400/20" aria-hidden="true" /> {legend.own}
            </span>
          ) : null}
        </figcaption>
      ) : null}
    </figure>
  );
}

export type TrendPoint = { id: string; label: string; value: number; bad?: boolean };

/** Simple value-over-time chart with the user's upper limit as a dashed line. */
export function TrendChart({
  points,
  limit,
  unit,
  locale,
  title,
}: {
  points: TrendPoint[];
  limit: number | null;
  unit: string;
  locale: string;
  title: string;
}) {
  if (points.length === 0) return null;
  const top = Math.max(...points.map((p) => p.value), limit ?? 0) * 1.25 || 1;
  const x = (i: number) => PAD.left + (points.length === 1 ? 0.5 : i / (points.length - 1)) * (W - PAD.left - PAD.right);
  const y = (v: number) => PAD.top + (1 - v / top) * (H - PAD.top - PAD.bottom);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * top);
  return (
    <figure className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} className="h-auto w-full">
        {ticks.map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} className="stroke-concrete-200" />
            <text x={PAD.left - 8} y={y(v) + 4} textAnchor="end" className="fill-concrete-500 text-[11px]">
              {formatNumber(v, locale, 1)}
            </text>
          </g>
        ))}
        <text x={12} y={PAD.top + 4} className="fill-concrete-400 text-[10px]">
          {unit}
        </text>
        {limit !== null ? (
          <line x1={PAD.left} x2={W - PAD.right} y1={y(limit)} y2={y(limit)} className="stroke-red-500" strokeWidth={1.5} strokeDasharray="6 4" />
        ) : null}
        <path
          d={points.map((p, i) => `${i ? 'L' : 'M'} ${x(i)},${y(p.value)}`).join(' ')}
          fill="none"
          className="stroke-accent-500"
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
        {points.map((p, i) => (
          <g key={p.id}>
            <circle cx={x(i)} cy={y(p.value)} r={p.bad ? 5 : 4} className={p.bad ? 'fill-red-500 stroke-white' : 'fill-accent-500 stroke-white'} strokeWidth={1.5}>
              <title>{`${p.label}: ${formatNumber(p.value, locale, 2)} ${unit}`}</title>
            </circle>
            {points.length <= 12 || i % Math.ceil(points.length / 12) === 0 ? (
              <text x={x(i)} y={H - PAD.bottom + 16} textAnchor="middle" className="fill-concrete-500 text-[10px]">
                {p.label}
              </text>
            ) : null}
          </g>
        ))}
      </svg>
    </figure>
  );
}
