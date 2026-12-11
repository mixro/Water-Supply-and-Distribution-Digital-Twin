import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LabelList } from 'recharts';
import { ChartTooltip, Legend } from './charts.jsx';

export const ENERGY_PARTS = [
  { key: 'intake', name: 'Raw-water intake', color: 'var(--s1)', type: 'bar' },
  { key: 'treatment', name: 'Treatment', color: 'var(--s3)', type: 'bar' },
  { key: 'highlift', name: 'High-lift / borehole pumping', color: 'var(--s7)', type: 'bar' },
  { key: 'booster', name: 'Booster pumping', color: 'var(--s4)', type: 'bar' },
  { key: 'losses', name: 'Spent on water lost to leaks', color: 'var(--s5)', type: 'bar' },
];

/** Horizontal stacked bars: kWh embedded in each m³ delivered to customers, per DMA. */
export default function EnergyByZone({ rows, height = 260 }) {
  const data = rows
    .map((r) => ({
      name: r.zone.name,
      intake: r.parts.intake,
      treatment: r.parts.treatment,
      highlift: r.parts.highlift,
      booster: r.parts.booster,
      losses: r.lossesShare,
      total: r.perDelivered,
    }))
    .sort((a, b) => b.total - a.total);
  return (
    <div>
      <Legend series={ENERGY_PARTS} />
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 40, left: 0, bottom: 0 }} barCategoryGap={8}>
          <CartesianGrid horizontal={false} />
          <XAxis type="number" tickLine={false} axisLine={false} tickFormatter={(v) => v.toFixed(1)} />
          <YAxis type="category" dataKey="name" width={130} tickLine={false} axisLine={false} />
          <Tooltip content={<ChartTooltip unit="kWh/m³" digits={3} />} cursor={{ fill: 'rgba(169,189,214,0.06)' }} />
          {ENERGY_PARTS.map((p, i) => (
            <Bar
              key={p.key}
              dataKey={p.key}
              name={p.name}
              stackId="e"
              fill={p.color}
              stroke="var(--panel)"
              strokeWidth={1}
              radius={i === ENERGY_PARTS.length - 1 ? [0, 4, 4, 0] : 0}
              isAnimationActive={false}
            >
              {i === ENERGY_PARTS.length - 1 && <LabelList dataKey="total" position="right" fill="var(--text)" fontSize={11} formatter={(v) => v.toFixed(2)} />}
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
