import { useMemo, useState } from 'react';
import { ResponsiveContainer, ComposedChart, Line, Area, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { TrendingUp, Target, CalendarClock, Gauge, LineChart, CalendarDays, SlidersHorizontal } from 'lucide-react';
import { useSim } from '../sim/SimulationContext.jsx';
import { zones, plants } from '../sim/network.js';
import { buildArchive, forecastZone, planningProjection } from '../sim/forecast.js';
import { Card, Kpi, PageIntro } from '../components/ui.jsx';
import { TimeChart, ChartTooltip, Legend, axisTick } from '../components/charts.jsx';
import { fmtDay, fmtDateTime } from '../sim/time.js';
import { f0, f1, compact } from '../utils/format.js';

const SCHEMES = [
  { id: 'wells', label: 'Wellfield phase 2 (+60k m³/d, 2028)', year: 2028, m3d: 60000 },
  { id: 'intake', label: 'River intake & plant expansion (+120k m³/d, 2030)', year: 2030, m3d: 120000 },
  { id: 'dam', label: 'New bulk-water scheme (+250k m³/d, 2033)', year: 2033, m3d: 250000 },
];

export default function Forecast() {
  const { sim } = useSim();
  const [target, setTarget] = useState('ALL');
  const [adjust, setAdjust] = useState(1);
  const [growth, setGrowth] = useState(4.5);
  const [nrwTarget, setNrwTarget] = useState(20);
  const [schemes, setSchemes] = useState({ wells: true, intake: false, dam: false });

  // archive is anchored to the session start so the model is trained once
  const [anchor] = useState(() => sim.time);
  const archive = useMemo(() => buildArchive(anchor), [anchor]);
  const fc = useMemo(() => forecastZone(archive, target, { adjust }), [archive, target, adjust]);

  const histTail = fc.hist.slice(-24 * 7);
  const chartData = [...histTail.map((h) => ({ t: h.t, actual: h.actual })), ...fc.fc.map((f) => ({ t: f.t, forecast: f.forecast, band: f.band }))];
  const capacityM3h = plants.reduce((a, p) => a + p.capacityM3d / 24, 0);
  const peak = fc.fc.reduce((m, f) => (f.forecast > m.forecast ? f : m), fc.fc[0]);
  const weekTotal = fc.daily.reduce((a, d) => a + d.total, 0);

  const baseYear = new Date(sim.time).getUTCFullYear();
  const plan = useMemo(
    () =>
      planningProjection({
        baseYear,
        growth: growth / 100,
        nrwTarget: nrwTarget / 100,
        additions: SCHEMES.filter((s) => schemes[s.id]),
      }),
    [baseYear, growth, nrwTarget, schemes],
  );
  const deficitYear = plan.find((r) => r.required > r.capacity)?.year;

  return (
    <>
      <PageIntro
        title="Water demand forecasting"
        icon={TrendingUp}
        right={
          <select value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Forecast area">
            <option value="ALL">Whole system</option>
            {zones.map((z) => <option key={z.id} value={z.id}>{z.name} DMA</option>)}
          </select>
        }
      >
        Short-term: a Holt-Winters model with a weekly seasonal cycle, trained on six weeks of hourly DMA inflow and
        back-tested on the most recent week. Long-term: a planning projection of demand against installed production
        capacity under population growth and leakage reduction assumptions.
      </PageIntro>

      <div className="kpis">
        <Kpi icon={Target} label="Back-test accuracy (MAPE)" value={f1(fc.backtestMape)} unit="%" foot={`Seasonal-naive benchmark ${f1(fc.naiveMape)} %`} />
        <Kpi icon={TrendingUp} label="Forecast, next 7 days" value={compact(weekTotal)} unit="m³" foot={`${compact(weekTotal / 7)} m³/day average`} />
        <Kpi icon={CalendarClock} label="Forecast peak hour" value={f0(peak.forecast)} unit="m³/h" foot={fmtDateTime(peak.t)} />
        <Kpi icon={Gauge} label={target === 'ALL' ? 'Peak vs installed capacity' : 'Peak-hour factor'} value={target === 'ALL' ? f0((peak.forecast / capacityM3h) * 100) : f1(peak.forecast / (weekTotal / 168))} unit={target === 'ALL' ? '%' : '×'} foot={target === 'ALL' ? `${f0(capacityM3h)} m³/h installed; storage covers the peaks` : 'Peak hour ÷ average hour'} />
      </div>

      <Card
        title="Hourly demand: last 7 days and 7-day forecast"
        icon={LineChart}
        sub="Inflow including leakage, m³/h · shaded band = 90 % prediction interval"
        right={
          <label className="row small" style={{ gap: 8 }}>
            What-if demand
            <select value={adjust} onChange={(e) => setAdjust(Number(e.target.value))}>
              <option value={1}>As forecast</option>
              <option value={1.1}>Heat wave +10 %</option>
              <option value={0.92}>Conservation campaign −8 %</option>
            </select>
          </label>
        }
      >
        <TimeChart
          data={chartData}
          unit="m³/h"
          height={300}
          tickFmt={fmtDay}
          series={[
            { key: 'band', name: '90 % interval', color: 'var(--s2)', type: 'band' },
            { key: 'actual', name: 'Measured', color: 'var(--s1)', type: 'line' },
            { key: 'forecast', name: 'Forecast', color: 'var(--s2)', type: 'line' },
          ]}
          refLines={[{ x: histTail[histTail.length - 1].t, label: 'Now', labelPos: 'insideTopLeft' }]}
        />
      </Card>

      <div className="grid g2">
        <Card icon={Target} title="Back-test on the most recent week" sub={`Model trained on earlier weeks · α=${fc.model.params.alpha}, β=${fc.model.params.beta}, γ=${fc.model.params.gamma}`}>
          <TimeChart
            data={fc.backtest}
            unit="m³/h"
            height={240}
            tickFmt={fmtDay}
            series={[
              { key: 'actual', name: 'Measured', color: 'var(--s1)', type: 'line' },
              { key: 'backtest', name: 'Predicted', color: 'var(--s2)', type: 'line', dashed: true },
            ]}
          />
        </Card>
        <Card icon={CalendarDays} title="Daily forecast" flush>
          <div className="table-wrap">
            <table className="t">
              <thead>
                <tr><th>Day</th><th className="num">Volume m³</th><th className="num">Peak m³/h</th><th className="num">vs avg day</th></tr>
              </thead>
              <tbody>
                {fc.daily.map((d) => (
                  <tr key={d.t}>
                    <td>{fmtDay(d.t)}</td>
                    <td className="num">{f0(d.total)}</td>
                    <td className="num">{f0(d.peak)}</td>
                    <td className="num">{f1(((d.total - weekTotal / 7) / (weekTotal / 7)) * 100)} %</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <div className="grid g-main-side">
        <Card icon="plant" title="Long-term planning: demand vs production capacity" sub="Average-day requirement including losses; peak day = 1.15 × average">
          <Legend
            series={[
              { key: 'required', name: 'Required production (avg day)', color: 'var(--s2)' },
              { key: 'peakDay', name: 'Peak day', color: 'var(--s4)' },
              { key: 'capacity', name: 'Installed capacity', color: 'var(--s3)' },
              { key: 'consumption', name: 'Customer consumption', color: 'var(--s1)' },
            ]}
          />
          <ResponsiveContainer width="100%" height={300}>
            <ComposedChart data={plan} margin={{ top: 6, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="year" tickLine={false} axisLine={{ stroke: 'var(--border-strong)' }} />
              <YAxis width={54} tickLine={false} axisLine={false} tickFormatter={axisTick} domain={[0, 'auto']} />
              <Tooltip content={<ChartTooltip unit="m³/d" labelFmt={(v) => v} />} />
              <Area type="stepAfter" dataKey="capacity" name="Installed capacity" stroke="var(--s3)" strokeWidth={2} fill="var(--s3)" fillOpacity={0.1} isAnimationActive={false} />
              <Line dataKey="consumption" name="Customer consumption" stroke="var(--s1)" strokeWidth={2} dot={false} isAnimationActive={false} />
              <Line dataKey="required" name="Required production" stroke="var(--s2)" strokeWidth={2} dot={false} isAnimationActive={false} />
              <Line dataKey="peakDay" name="Peak day" stroke="var(--s4)" strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </Card>
        <Card icon={SlidersHorizontal} title="Planning assumptions">
          <div className="col" style={{ gap: 14 }}>
            <label className="field">
              Population & connection growth: {growth.toFixed(1)} % per year
              <input type="range" min="2" max="7" step="0.1" value={growth} onChange={(e) => setGrowth(Number(e.target.value))} />
            </label>
            <label className="field">
              NRW target after 10 years: {nrwTarget} %
              <input type="range" min="10" max="35" step="1" value={nrwTarget} onChange={(e) => setNrwTarget(Number(e.target.value))} />
            </label>
            <div className="col" style={{ gap: 6 }}>
              <span className="small muted">Capacity schemes (illustrative)</span>
              {SCHEMES.map((s) => (
                <label key={s.id} className="row small" style={{ gap: 8 }}>
                  <input type="checkbox" checked={schemes[s.id]} onChange={(e) => setSchemes({ ...schemes, [s.id]: e.target.checked })} />
                  {s.label}
                </label>
              ))}
            </div>
            <div className="disclaimer" style={{ color: deficitYear ? 'var(--warn-text)' : 'var(--good-text)' }}>
              {deficitYear
                ? `Average-day demand exceeds installed capacity from ${deficitYear}. Add schemes or cut losses to close the gap.`
                : 'Installed capacity covers average-day demand across the planning horizon.'}
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
