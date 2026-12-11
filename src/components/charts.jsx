import { ResponsiveContainer, ComposedChart, Line, Area, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, ReferenceArea } from 'recharts';
import { fmtTime, fmtDateTime } from '../sim/time.js';

export const SERIES = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)', 'var(--s7)'];
// Raw hex values for places that cannot resolve CSS variables (SVG gradients, canvas)
export const SERIES_HEX = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef'];

function fmtVal(v, digits) {
  if (!Number.isFinite(v)) return '–';
  return v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function axisTick(v) {
  const a = Math.abs(v);
  if (a >= 10000) return `${(v / 1000).toFixed(a >= 100000 ? 0 : 1)}k`;
  if (a >= 10 || v === 0) return v.toFixed(0);
  if (a >= 1) return v.toFixed(1);
  return v.toFixed(2);
}

export function ChartTooltip({ active, payload, label, unit, digits = 0, labelFmt = fmtDateTime }) {
  if (!active || !payload?.length) return null;
  const rows = payload.filter((p) => p.value != null && !p.payload?.__hide);
  return (
    <div className="chart-tip">
      <div className="tt">{typeof label === 'number' ? labelFmt(label) : label}</div>
      {rows.map((p) => (
        <div className="tr" key={p.dataKey}>
          <span className="k">
            <span className="swatch" style={{ background: p.color || p.stroke || p.fill }} />
            {p.name}
          </span>
          <span className="v">
            {Array.isArray(p.value) ? `${fmtVal(p.value[0], digits)} – ${fmtVal(p.value[1], digits)}` : fmtVal(p.value, digits)} {p.unit ?? unit}
          </span>
        </div>
      ))}
    </div>
  );
}

export function Legend({ series }) {
  if (!series || series.length < 2) return null;
  return (
    <div className="legend" style={{ marginBottom: 8 }}>
      {series.map((s) => (
        <span key={s.key}>
          <span className={`swatch ${s.type === 'bar' || s.type === 'band' ? '' : 'line'}`} style={{ background: s.color, opacity: s.type === 'band' ? 0.4 : 1 }} />
          {s.name}
        </span>
      ))}
    </div>
  );
}

/**
 * Time-series chart. `series`: [{ key, name, color, type: 'line'|'area'|'bar'|'band', dashed }]
 * A 'band' series expects its dataKey to hold [low, high].
 */
export function TimeChart({
  data, series, unit, digits = 0, height = 240, yDomain, refLines = [], refAreas = [], xKey = 't', tickFmt = fmtTime, stacked = false, legend = true,
}) {
  return (
    <div>
      {legend && <Legend series={series} />}
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={data} margin={{ top: 6, right: 8, bottom: 0, left: 0 }}>
          <defs>
            {series.filter((s) => s.type === 'area').map((s) => (
              <linearGradient key={s.key} id={`grad-${s.key.replace(/[^a-z0-9]/gi, '')}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={0.35} />
                <stop offset="100%" stopColor={s.color} stopOpacity={0.02} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid vertical={false} />
          <XAxis dataKey={xKey} type="number" scale="time" domain={['dataMin', 'dataMax']} tickFormatter={tickFmt} tickLine={false} axisLine={{ stroke: 'rgba(117,144,178,0.25)' }} minTickGap={40} />
          <YAxis width={54} tickLine={false} axisLine={false} domain={yDomain ?? [0, 'auto']} tickFormatter={axisTick} />
          <Tooltip content={<ChartTooltip unit={unit} digits={digits} />} cursor={{ stroke: 'rgba(169,189,214,0.35)', strokeWidth: 1 }} />
          {refAreas.map((r, i) => (
            <ReferenceArea key={i} {...r} />
          ))}
          {refLines.map((r, i) => (
            <ReferenceLine key={i} strokeDasharray="4 4" stroke={r.color ?? 'rgba(169,189,214,0.5)'} {...r} label={r.label ? { value: r.label, fill: '#a9bdd6', fontSize: 11, position: r.labelPos ?? 'insideTopRight' } : undefined} />
          ))}
          {series.map((s) => {
            if (s.type === 'band')
              return <Area key={s.key} dataKey={s.key} name={s.name} stroke="none" fill={s.color} fillOpacity={0.18} isAnimationActive={false} activeDot={false} />;
            if (s.type === 'area')
              return <Area key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} fill={`url(#grad-${s.key.replace(/[^a-z0-9]/gi, '')})`} stackId={stacked ? 'a' : undefined} dot={false} isAnimationActive={false} activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--panel)' }} />;
            if (s.type === 'bar')
              return <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} stackId={stacked ? 'a' : undefined} radius={stacked ? 0 : [4, 4, 0, 0]} isAnimationActive={false} />;
            return <Line key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} strokeDasharray={s.dashed ? '5 4' : undefined} dot={false} isAnimationActive={false} activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--panel)' }} connectNulls />;
          })}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Tiny inline trend line for tables and tiles (no axes, no hover: decorative context only). */
export function Sparkline({ values, color = 'var(--water-2)', width = 110, height = 28 }) {
  if (!values || values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * width},${height - 2 - ((v - min) / span) * (height - 4)}`).join(' ');
  return (
    <svg width={width} height={height} aria-hidden="true">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
