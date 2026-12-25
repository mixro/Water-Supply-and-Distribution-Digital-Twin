import { Link, useNavigate } from 'react-router-dom';
import { Siren, Activity, ScrollText, Map as MapIcon, FlaskConical, GraduationCap } from 'lucide-react';
import { useSim } from '../sim/SimulationContext.jsx';
import { reservoirs, zones, plants, stations, byId } from '../sim/network.js';
import { Card, IconTile, LiveValue, Status, Meter, SEVERITY_KIND } from '../components/ui.jsx';
import { Sparkline, TimeChart } from '../components/charts.jsx';
import EventFeed from '../components/EventFeed.jsx';
import TwinView from '../components/network/TwinView.jsx';
import { twinHref } from '../components/assetLinks.jsx';
import AssetIcon from '../components/icons/AssetIcon.jsx';
import { fmtTime } from '../sim/time.js';
import { f0, f1, f2, compact, tzs } from '../utils/format.js';

export function levelKind(pct) {
  if (pct < 0.07) return ['crit', 'Critical'];
  if (pct < 0.15) return ['warn', 'Low'];
  if (pct > 0.98) return ['warn', 'Overflow'];
  return ['good', 'Normal'];
}

export function pressureKind(p) {
  if (p < 4) return ['crit', 'No supply'];
  if (p < 10) return ['warn', 'Low'];
  if (p > 75) return ['warn', 'High'];
  return ['good', 'Normal'];
}

/** Everything the opening section needs to say about the state of the network. */
function summarise(sim) {
  const T = sim.totals;
  const rank = (a) => (a.severity === 'critical' ? 0 : 1);
  const alarms = sim.alarms.filter((a) => !a.cleared && a.severity !== 'info').sort((a, b) => rank(a) - rank(b) || b.raised - a.raised);
  const critical = alarms.filter((a) => a.severity === 'critical').length;
  const capacity = plants.reduce((a, p) => a + p.capacityM3d, 0) / 24;
  const down = stations.filter((s) => sim.stations[s.id].outage).length;
  const lowTanks = reservoirs.filter((r) => sim.reservoirs[r.id].pct < 0.15);
  const lowest = zones.reduce((a, z) => (sim.zones[z.id].pressure < sim.zones[a.id].pressure ? z : a), zones[0]);
  const lowestP = sim.zones[lowest.id].pressure;
  const leaks = sim.leaks.filter((l) => l.status === 'detected' || l.status === 'repairing');
  const waiting = leaks.filter((l) => l.status === 'detected').length;
  return {
    alarms,
    state: critical
      ? { kind: 'crit', text: `${critical} critical alarm${critical > 1 ? 's' : ''}` }
      : alarms.length ? { kind: 'warn', text: `${alarms.length} warning${alarms.length > 1 ? 's' : ''}` } : { kind: 'good', text: 'Operating normally' },
    health: [
      {
        to: '/plants', icon: 'plant', title: 'Production', value: f0(T.production), unit: 'm³/h', note: `${f0((T.production / capacity) * 100)} % of treatment capacity`,
        status: down ? ['crit', `${down} pump station${down > 1 ? 's' : ''} out`] : ['good', 'Normal'],
      },
      {
        to: '/reservoirs', icon: 'reservoir', title: 'Storage', value: f0((T.storage / T.storageCap) * 100), unit: '% full', note: `${compact(T.storage)} of ${compact(T.storageCap)} m³`,
        status: lowTanks.length ? [lowTanks.some((r) => sim.reservoirs[r.id].pct < 0.07) ? 'crit' : 'warn', `${lowTanks.length} low`] : ['good', 'Normal'],
      },
      { to: '/monitoring', icon: 'sensor', title: 'Lowest pressure', value: f1(lowestP), unit: 'm', note: lowest.name, status: pressureKind(lowestP) },
      {
        to: '/leakage', icon: 'leak', title: 'Open leaks', value: f0(leaks.length), unit: '', note: `${f0(T.losses)} m³/h lost, including background`,
        status: waiting ? ['crit', `${waiting} to dispatch`] : leaks.length ? ['info', 'Crew on site'] : ['good', 'None found'],
      },
    ],
  };
}

function Headline({ label, value, unit, note, values }) {
  return (
    <div className="headline">
      <span className="headline-label">{label}</span>
      <strong><LiveValue text={value} />{unit && <small> {unit}</small>}</strong>
      <span className="headline-note">{note}</span>
      {values?.length > 2 && <Sparkline values={values} width={120} height={26} color="rgba(255,255,255,0.75)" />}
    </div>
  );
}

const Section = ({ title, children }) => (
  <section className="ov-section">
    <h2>{title}</h2>
    {children}
  </section>
);

export default function Overview() {
  const { sim } = useSim();
  const navigate = useNavigate();
  const T = sim.totals;
  const today = sim.today;
  const day = (k) => sim.history.slice(-288).filter((_, i) => i % 6 === 0).map((h) => h[k]).filter(Number.isFinite);
  const { alarms, state, health } = summarise(sim);

  return (
    <>
      <header className="ov-hero">
        <div className="ov-hero-top">
          <div>
            <Link to="/alarms" className="ov-state"><Status kind={state.kind}>{state.text}</Status></Link>
            <h1>System overview</h1>
            <p>The state of the simulated network right now, from the river to the tap.</p>
          </div>
          <div className="row wrap ov-actions">
            <Link to="/network" className="btn primary"><MapIcon /> Network Twin</Link>
            <Link to="/simulation" className="btn"><FlaskConical /> Simulation Center</Link>
            <Link to="/learn/water-journey" className="btn"><GraduationCap /> Learn how it works</Link>
          </div>
        </div>
        <div className="ov-headlines">
          <Headline label="Delivered to customers" value={f0(T.consumption)} unit="m³/h" note={`${compact(today?.delivered ?? 0)} m³ so far today`} values={day('consumption')} />
          <Headline label="Energy per m³ delivered" value={f2(sim.rolling.kwhPerM3)} unit="kWh/m³" note={`24 h average, ${f2(T.kwhPerM3)} now`} values={day('kwhPerM3')} />
          <Headline label="Water lost (NRW)" value={f1(sim.rolling.nrwPct)} unit="%" note={`24 h average, ${f1(T.nrwPct)} % now`} values={day('nrwPct')} />
          <Headline label="Energy cost today" value={tzs(today?.cost ?? 0)} note={`${f1(T.totalKw / 1000)} MW now, ${T.tariff.name.toLowerCase()} tariff`} values={day('totalKw')} />
        </div>
      </header>

      <div className="ov-health">
        {health.map((h) => (
          <Link key={h.title} to={h.to} className="card ov-tile">
            <span className="ov-tile-head">
              <span className="ov-tile-title"><IconTile icon={h.icon} size={28} /> {h.title}</span>
              <Status kind={h.status[0]}>{h.status[1]}</Status>
            </span>
            <strong><LiveValue text={h.value} />{h.unit && <small> {h.unit}</small>}</strong>
            <span className="small muted">{h.note}</span>
          </Link>
        ))}
      </div>

      <div className="grid g-main-side ov-live">
        <Card icon="pipe" title="Live network" sub="Select an asset to open it in the Network Twin">
          <TwinView sim={sim} onSelect={(id) => id && navigate(twinHref(id))} layers={{ flow: true, labels: true, pressure: true }} height={470} />
        </Card>
        <div className="col ov-side">
          <Card icon={Siren} tone={alarms.length ? 'crit' : 'good'} title="Needs attention" right={<Link to="/alarms" className="small">All alarms</Link>}>
            {alarms.length === 0 ? (
              <p className="small muted" style={{ margin: 0 }}>Nothing needs attention right now.</p>
            ) : (
              <ul className="ov-alarms">
                {alarms.slice(0, 4).map((a) => (
                  <li key={a.id}>
                    <Status kind={SEVERITY_KIND[a.severity]}>{a.severity === 'critical' ? 'Critical' : 'Warning'}</Status>
                    <span>{a.message}</span>
                    <span className="mono tiny muted">{fmtTime(a.raised)}</span>
                  </li>
                ))}
                {alarms.length > 4 && <li className="small muted">and {alarms.length - 4} more</li>}
              </ul>
            )}
          </Card>
          <Card icon="reservoir" className="ov-tanks" title="Reservoirs and tanks" right={<Link to="/reservoirs" className="small">Details</Link>}>
            <div className="col" style={{ gap: 14 }}>
              {reservoirs.map((r) => {
                const rs = sim.reservoirs[r.id];
                const [kind, label] = levelKind(rs.pct);
                return (
                  <div key={r.id}>
                    <div className="row small" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                      <span>{r.name}</span>
                      <span className="row" style={{ gap: 8 }}>
                        {kind !== 'good' && <Status kind={kind}>{label}</Status>}
                        <span className="muted tiny">{rs.trend >= 0 ? 'filling' : 'draining'}</span>
                        <span className="mono">{f0(rs.pct * 100)} %</span>
                      </span>
                    </div>
                    <Meter value={rs.pct} />
                    <div className="tiny muted" style={{ marginTop: 5 }}>In {f0(rs.inflow)} · out {f0(rs.outflow)} m³/h</div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>

      <Section title="Last 48 hours">
      <div className="grid g2">
        <Card icon={Activity} title="Supply and demand balance" sub="m³/h, 5-minute samples">
          <TimeChart
            data={sim.history}
            unit="m³/h"
            height={240}
            series={[
              { key: 'production', name: 'Production', color: 'var(--s1)', type: 'line' },
              { key: 'supplied', name: 'Into DMAs', color: 'var(--s3)', type: 'line' },
              { key: 'consumption', name: 'Customer use', color: 'var(--s2)', type: 'line' },
            ]}
          />
        </Card>
        <Card icon="energy" tone="energy" title="Energy per cubic metre delivered" sub={`Pumping, treatment and intake, kWh/m³ · dashed line: 24 h average, ${f2(sim.rolling.kwhPerM3)}`}>
          <TimeChart
            data={sim.history}
            unit="kWh/m³"
            digits={2}
            height={240}
            series={[{ key: 'kwhPerM3', name: 'kWh/m³', color: 'var(--s7)', type: 'area' }]}
            refLines={[{ y: sim.rolling.kwhPerM3 }]}
          />
        </Card>
      </div>
      </Section>

      <Section title="Districts and plants">

      <div className="grid g-main-side">
        <Card icon="zone" title="District metered areas" sub="Inlet flow and critical-point pressure" right={<Link to="/monitoring" className="small">Monitoring</Link>} flush>
          <div className="table-wrap">
            <table className="t district-table">
              <thead>
                <tr><th>DMA</th><th className="hide-phone">Fed from</th><th className="num">Inflow m³/h</th><th className="num">Pressure m</th><th className="num hide-phone">Losses</th><th>Status</th></tr>
              </thead>
              <tbody>
                {zones.map((z) => {
                  const zs = sim.zones[z.id];
                  const [kind, label] = pressureKind(zs.pressure);
                  const leak = sim.leaks.some((l) => l.target === z.id && l.status === 'detected');
                  return (
                    <tr key={z.id}>
                      <td><span className="cell-icon"><AssetIcon id={z.id} size={16} />{z.name}</span></td>
                      <td className="muted hide-phone">{byId[z.reservoir].short}</td>
                      <td className="num">{f0(zs.meterFlow)}</td>
                      <td className="num">{f1(zs.meterPressure)}</td>
                      <td className="num hide-phone">{f0(((zs.leakage + zs.burst) / zs.inflow) * 100)} %</td>
                      <td>{leak ? <Status kind="crit">Leak alarm</Status> : <Status kind={kind}>{label}</Status>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
        <Card icon="plant" title="Treatment plants" right={<Link to="/plants" className="small">Details</Link>} flush>
          <div className="table-wrap">
          <table className="t">
            <thead>
              <tr><th>Plant</th><th className="num">Output m³/h</th><th className="num">Load</th><th className="num">NTU</th></tr>
            </thead>
            <tbody>
              {plants.map((p) => {
                const ps = sim.plants[p.id];
                return (
                  <tr key={p.id}>
                    <td><span className="cell-icon"><AssetIcon id={p.id} size={16} />{p.short}</span></td>
                    <td className="num">{f0(ps.production)}</td>
                    <td className="num">{f0(ps.utilisation * 100)} %</td>
                    <td className="num">{f2(ps.turbidity)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </Card>
      </div>
      </Section>

      <Card icon={ScrollText} title="Event log" right={<Link to="/alarms" className="small">All events</Link>}>
        <EventFeed events={sim.events} limit={6} />
      </Card>
    </>
  );
}
