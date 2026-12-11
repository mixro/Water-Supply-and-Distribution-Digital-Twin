import { useSearchParams } from 'react-router-dom';
import { useScrollToDetail, MapLink } from '../components/assetLinks.jsx';
import { useId } from 'react';
import { useSim } from '../sim/SimulationContext.jsx';
import { reservoirs, stations, zones, byId } from '../sim/network.js';
import { Card, PageIntro, Status } from '../components/ui.jsx';
import { TimeChart, SERIES } from '../components/charts.jsx';
import { levelKind } from './Overview.jsx';
import { Database, Activity } from 'lucide-react';
import { f0, f1, f2 } from '../utils/format.js';

function Tank({ pct, inflow, outflow }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const h = 120 * pct;
  const y = 20 + 120 - h;
  return (
    <svg viewBox="0 0 140 160" width="120" height="138" aria-hidden="true">
      <defs>
        <linearGradient id={`tw${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#38bdf8" />
          <stop offset="1" stopColor="#0369a1" />
        </linearGradient>
        <clipPath id={`tc${uid}`}><rect x="20" y="20" width="100" height="120" rx="8" /></clipPath>
      </defs>
      <rect x="20" y="20" width="100" height="120" rx="8" style={{ fill: 'var(--tank-empty)' }} />
      <g clipPath={`url(#tc${uid})`}>
        <g transform={`translate(0 ${y.toFixed(1)})`}>
          <g className="tank-wave">
            <path d="M-40,0 q12.5,-5 25,0 t25,0 t25,0 t25,0 t25,0 t25,0 t25,0 t25,0 V140 H-40 Z" fill={`url(#tw${uid})`} opacity="0.92" />
          </g>
        </g>
      </g>
      <rect x="20" y="20" width="100" height="120" rx="8" fill="none" stroke="var(--water-2)" strokeWidth="2" />
      {[0.25, 0.5, 0.75].map((m) => (
        <line key={m} x1="112" x2="120" y1={20 + 120 * (1 - m)} y2={20 + 120 * (1 - m)} stroke="var(--water-2)" />
      ))}
      <text x="70" y="86" textAnchor="middle" style={{ fill: '#fff', paintOrder: 'stroke', stroke: '#0a3354', strokeWidth: 4 }} fontFamily="var(--mono)" fontSize="20" fontWeight="600">
        {(pct * 100).toFixed(0)}%
      </text>
      <path d="M0,30 H20" style={{ stroke: inflow > 0 ? 'var(--water)' : 'var(--border-strong)' }} strokeWidth="4" className={inflow > 0 ? 'pipe-anim' : ''} />
      <path d="M120,130 H140" style={{ stroke: outflow > 0 ? 'var(--water-2)' : 'var(--border-strong)' }} strokeWidth="4" className={outflow > 0 ? 'pipe-anim' : ''} />
    </svg>
  );
}

export default function Reservoirs() {
  const { sim } = useSim();
  const [params] = useSearchParams();
  const focus = params.get('asset');
  useScrollToDetail(focus);
  return (
    <>
      <PageIntro title="Reservoirs & storage tanks" icon="reservoir">
        Service storage balances steady pumping against the double-peaked daily demand. Levels fall through the morning and
        evening peaks and recover overnight; the twin projects time-to-empty from the current net outflow.
      </PageIntro>

      <div className="grid g3">
        {reservoirs.map((r) => {
          const rs = sim.reservoirs[r.id];
          const [kind, label] = levelKind(rs.pct);
          const feeds = [...zones.filter((z) => z.reservoir === r.id).map((z) => z.name), ...stations.filter((s) => s.from === r.id).map((s) => s.short)];
          const fedBy = stations.filter((s) => s.to === r.id).map((s) => s.short);
          const retention = rs.outflow > 0 ? rs.volume / rs.outflow : null;
          return (
            <Card key={r.id} id={`asset-${r.id}`} className={focus === r.id ? 'asset-focused' : ''} icon="reservoir" title={r.name} sub={r.construction} right={<Status kind={kind}>{label}</Status>}>
              <div className="row" style={{ alignItems: 'flex-start', gap: 14 }}>
                <Tank pct={rs.pct} inflow={rs.inflow} outflow={rs.outflow} />
                <table className="t" style={{ fontSize: 12.5 }}>
                  <tbody>
                    <tr><td className="muted">Level</td><td className="num">{f2(rs.level)} / {f1(r.maxLevel)} m</td></tr>
                    <tr><td className="muted">Volume</td><td className="num">{f0(rs.volume)} m³</td></tr>
                    <tr><td className="muted">Inflow</td><td className="num">{f0(rs.inflow)} m³/h</td></tr>
                    <tr><td className="muted">Outflow</td><td className="num">{f0(rs.outflow)} m³/h</td></tr>
                    <tr><td className="muted">Trend</td><td className="num">{rs.trend >= 0 ? '▲' : '▼'} {f2(Math.abs(rs.trend))} m/h</td></tr>
                    <tr><td className="muted">Time to empty</td><td className="num">{rs.hoursToEmpty != null ? `${f1(rs.hoursToEmpty)} h` : 'Filling'}</td></tr>
                    <tr><td className="muted">Retention</td><td className="num">{retention != null ? `${f1(retention)} h` : '–'}</td></tr>
                  </tbody>
                </table>
              </div>
              <div className="tiny muted" style={{ marginTop: 8 }}>
                Fed by {fedBy.join(', ') || '–'} · supplies {feeds.join(', ')} · TWL {f0(r.elevation + r.maxLevel)} m a.s.l.
              </div>
              <div className="row" style={{ marginTop: 10 }}><MapLink id={r.id} /></div>
            </Card>
          );
        })}
        <Card icon={Database} title="Storage summary">
          <div className="col" style={{ gap: 6 }}>
            <div className="mono" style={{ fontSize: 28 }}>{f0((sim.totals.storage / sim.totals.storageCap) * 100)} %</div>
            <div className="small muted">{f0(sim.totals.storage)} of {f0(sim.totals.storageCap)} m³ in service storage</div>
            <div className="small muted">
              Equivalent to {f1(sim.totals.storage / Math.max(1, sim.totals.supplied))} hours of current demand if all
              production stopped.
            </div>
          </div>
        </Card>
      </div>

      <Card icon={Activity} title="Reservoir levels" sub="% of top water level, last 48 h">
        <TimeChart
          data={sim.history}
          unit="%"
          height={280}
          yDomain={[0, 100]}
          series={reservoirs.map((r, i) => ({ key: `${r.id}:pct`, name: r.short, color: SERIES[i], type: 'line' }))}
          refLines={[{ y: 15, label: 'Low-level alarm', color: 'rgba(251,179,21,0.6)' }]}
        />
      </Card>
    </>
  );
}
