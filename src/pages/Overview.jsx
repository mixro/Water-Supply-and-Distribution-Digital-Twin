import { Link, useNavigate } from 'react-router-dom';
import { Zap, Coins, Siren, LayoutDashboard, Activity, ScrollText } from 'lucide-react';
import { useSim } from '../sim/SimulationContext.jsx';
import { reservoirs, zones, plants, byId } from '../sim/network.js';
import { Card, Kpi, Status, Meter, PageIntro } from '../components/ui.jsx';
import { TimeChart } from '../components/charts.jsx';
import EventFeed from '../components/EventFeed.jsx';
import TwinView from '../components/network/TwinView.jsx';
import { twinHref } from '../components/assetLinks.jsx';
import AssetIcon from '../components/icons/AssetIcon.jsx';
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

export default function Overview() {
  const { sim } = useSim();
  const navigate = useNavigate();
  const T = sim.totals;
  const today = sim.today;
  const spark = (k) => sim.history.slice(-96).map((h) => h[k]).filter(Number.isFinite);
  const openLeaks = sim.leaks.filter((l) => l.status === 'detected' || l.status === 'repairing');

  return (
    <>
      <div className="overview-backdrop" aria-hidden="true" />
      <PageIntro title="System overview" icon={LayoutDashboard}>
        Live operating picture of the simulated network: production, storage, distribution, losses and the energy it takes to
        deliver each cubic metre to customers.
      </PageIntro>

      <div className="kpis">
        <Kpi hero icon={Zap} spark={spark('kwhPerM3')} label="Energy intensity (24 h rolling)" value={f2(sim.rolling.kwhPerM3)} unit="kWh/m³" foot={`Now ${f2(T.kwhPerM3)} kWh/m³ · per m³ delivered to customers`} />
        <Kpi icon="plant" spark={spark('production')} label="Production" value={f0(T.production)} unit="m³/h" foot={`${compact(T.production * 24)} m³/day equivalent`} />
        <Kpi icon="zone" spark={spark('consumption')} label="Customer consumption" value={f0(T.consumption)} unit="m³/h" foot={`${compact(today?.delivered ?? 0)} m³ delivered today`} />
        <Kpi icon="leak" tone="crit" spark={spark('losses')} label="Water losses (NRW, 24 h)" value={f1(sim.rolling.nrwPct)} unit="%" foot={`${f0(T.losses)} m³/h lost right now`} />
        <Kpi icon="reservoir" label="Network storage" value={f0((T.storage / T.storageCap) * 100)} unit="%" foot={`${compact(T.storage)} of ${compact(T.storageCap)} m³`} />
        <Kpi icon="energy" tone="energy" spark={spark('totalKw')} label="Electrical demand" value={f2(T.totalKw / 1000)} unit="MW" foot={`${T.tariff.name} tariff · TZS ${T.tariff.rate}/kWh (assumed)`} />
        <Kpi icon={Coins} tone="warn" label="Energy cost today" value={tzs(today?.cost ?? 0)} foot={`${compact(today?.energyKwh ?? 0)} kWh since midnight`} />
        <Kpi icon={Siren} tone="crit" label="Active alarms" value={f0(T.activeAlarms)} foot={`${openLeaks.length} open leak${openLeaks.length === 1 ? '' : 's'} under investigation`} />
      </div>

      <div className="grid g-main-side">
        <Card icon="pipe" title="Live network" sub="Water moving from source to tap across the city · click an asset to open the full twin" right={<Link to="/network" className="small">Open network twin</Link>} flush>
          <div style={{ padding: 10 }}>
            <TwinView sim={sim} onSelect={(id) => id && navigate(twinHref(id))} layers={{ flow: true, labels: false, pressure: true }} height={470} />
          </div>
        </Card>
        <Card icon="reservoir" title="Reservoirs & tanks" right={<Link to="/reservoirs" className="small">Details</Link>}>
          <div className="col" style={{ gap: 14 }}>
            {reservoirs.map((r) => {
              const rs = sim.reservoirs[r.id];
              const [kind, label] = levelKind(rs.pct);
              return (
                <div key={r.id}>
                  <div className="row small" style={{ justifyContent: 'space-between', marginBottom: 5 }}>
                    <span>{r.name}</span>
                    <span className="row" style={{ gap: 8 }}>
                      <span className="mono">{f0(rs.pct * 100)} %</span>
                      <Status kind={kind}>{label}</Status>
                    </span>
                  </div>
                  <Meter value={rs.pct} />
                  <div className="tiny muted" style={{ marginTop: 4 }}>
                    In {f0(rs.inflow)} · Out {f0(rs.outflow)} m³/h · {rs.trend >= 0 ? 'filling' : 'draining'} {f2(Math.abs(rs.trend))} m/h
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <div className="grid g2">
        <Card icon={Activity} title="Supply and demand balance" sub="Last 48 h, 5-minute SCADA samples">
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
        <Card icon="energy" tone="energy" title="Energy per cubic metre delivered" sub="Instantaneous system kWh/m³ (pumping + treatment + intake)">
          <TimeChart
            data={sim.history}
            unit="kWh/m³"
            digits={2}
            height={240}
            series={[{ key: 'kwhPerM3', name: 'kWh/m³', color: 'var(--s7)', type: 'area' }]}
            refLines={[{ y: sim.rolling.kwhPerM3, label: `24 h avg ${f2(sim.rolling.kwhPerM3)}` }]}
          />
        </Card>
      </div>

      <div className="grid g-main-side">
        <Card icon="zone" title="District metered areas" sub="Inlet flow and critical-point pressure" right={<Link to="/monitoring" className="small">Monitoring</Link>} flush>
          <div className="table-wrap">
            <table className="t">
              <thead>
                <tr><th>DMA</th><th>Fed from</th><th className="num">Inflow m³/h</th><th className="num">Pressure m</th><th className="num">Losses</th><th>Status</th></tr>
              </thead>
              <tbody>
                {zones.map((z) => {
                  const zs = sim.zones[z.id];
                  const [kind, label] = pressureKind(zs.pressure);
                  const leak = sim.leaks.some((l) => l.target === z.id && l.status === 'detected');
                  return (
                    <tr key={z.id}>
                      <td><span className="cell-icon"><AssetIcon id={z.id} size={16} />{z.name}</span></td>
                      <td className="muted">{byId[z.reservoir].short}</td>
                      <td className="num">{f0(zs.meterFlow)}</td>
                      <td className="num">{f1(zs.meterPressure)}</td>
                      <td className="num">{f0(((zs.leakage + zs.burst) / zs.inflow) * 100)} %</td>
                      <td>{leak ? <Status kind="crit">Leak alarm</Status> : <Status kind={kind}>{label}</Status>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
        <Card icon="plant" title="Treatment plants" right={<Link to="/plants" className="small">Details</Link>}>
          <div className="table-wrap">
          <table className="t">
            <thead>
              <tr><th>Plant</th><th className="num">Output m³/h</th><th className="num">Load</th><th className="num">Turbidity NTU</th></tr>
            </thead>
            <tbody>
              {plants.map((p) => {
                const ps = sim.plants[p.id];
                return (
                  <tr key={p.id}>
                    <td><span className="cell-icon"><AssetIcon id={p.id} size={16} />{p.name}</span></td>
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

      <Card icon={ScrollText} title="Event log" right={<Link to="/alarms" className="small">All events</Link>}>
        <EventFeed events={sim.events} limit={8} />
      </Card>
    </>
  );
}
