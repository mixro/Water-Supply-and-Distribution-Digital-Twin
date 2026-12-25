// Building blocks shared by the lessons and their interactive models.
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, ReferenceDot, ResponsiveContainer } from 'recharts';
import { Lightbulb, Calculator } from 'lucide-react';
import { axisTick, ChartTooltip, Legend } from '../components/charts.jsx';

export const Eq = ({ children }) => <div className="eq mono">{children}</div>;

export const Example = ({ title = 'Worked example', children }) => (
  <aside className="lesson-box example">
    <strong><Calculator /> {title}</strong>
    <div>{children}</div>
  </aside>
);

export const Practice = ({ children }) => (
  <aside className="lesson-box practice">
    <strong><Lightbulb /> In practice</strong>
    <div>{children}</div>
  </aside>
);

export function Slider({ label, unit, value, min, max, step = 1, onChange, fmt = (v) => v }) {
  return (
    <label className="field">
      <span className="row" style={{ justifyContent: 'space-between' }}>
        <span>{label}</span>
        <span className="mono" style={{ color: 'var(--text)' }}>{fmt(value)} {unit}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

/** Readouts: [{ label, value, unit, kind }] where kind colours the tile (good, warn, crit). */
export function Readouts({ items }) {
  return (
    <div className="readouts" aria-live="polite">
      {items.map((r) => (
        <div key={r.label} className={`readout ${r.kind ?? ''}`}>
          <span>{r.label}</span>
          <strong className="mono">{r.value}{r.unit && <small> {r.unit}</small>}</strong>
        </div>
      ))}
    </div>
  );
}

/** Interactive model frame: controls on the left, result on the right, a task to try underneath. */
export function Model({ controls, children, tryThis }) {
  return (
    <div className="model">
      <div className="model-body">
        <div className="col" style={{ gap: 16 }}>{controls}</div>
        <div className="col" style={{ gap: 14, minWidth: 0 }}>{children}</div>
      </div>
      {tryThis && <p className="try-this"><strong>Try this:</strong> {tryThis}</p>}
    </div>
  );
}

/** Line chart over a plain numeric x axis. series: [{ key, name, color, dashed }] */
export function XYPlot({ data, series, xLabel, unit, digits = 0, height = 220, yDomain = [0, 'auto'], dot, refLines = [], xFmt = axisTick }) {
  return (
    <div>
      <Legend series={series} />
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 16, left: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="x" type="number" domain={['dataMin', 'dataMax']} tickFormatter={xFmt} tickLine={false} minTickGap={30}
            axisLine={{ stroke: 'var(--border-strong)' }} label={{ value: xLabel, position: 'insideBottom', offset: -10, fill: 'var(--muted)', fontSize: 11 }}
          />
          <YAxis width={50} tickLine={false} axisLine={false} domain={yDomain} tickFormatter={axisTick} allowDataOverflow />
          <Tooltip content={<ChartTooltip unit={unit} digits={digits} labelFmt={(v) => `${xLabel}: ${xFmt(v)}`} />} cursor={{ stroke: 'var(--faint)' }} />
          {refLines.map((r) => (
            <ReferenceLine key={r.label ?? r.y ?? r.x} x={r.x} y={r.y} stroke={r.color ?? 'var(--muted)'} strokeDasharray="4 4"
              label={{ value: r.label, fill: 'var(--text-2)', fontSize: 11, position: r.x != null ? 'insideTopRight' : 'insideBottomLeft' }} />
          ))}
          {series.map((s) => (
            <Line key={s.key} dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} strokeDasharray={s.dashed ? '5 4' : undefined} dot={false} isAnimationActive={false} />
          ))}
          {dot && <ReferenceDot x={dot.x} y={dot.y} r={6} fill="var(--water)" stroke="var(--panel)" strokeWidth={2} />}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
