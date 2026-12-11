import { useMemo } from 'react';
import { useAssetParam, useScrollToDetail, AssetBar, MapLink } from '../components/assetLinks.jsx';
import { useSim } from '../sim/SimulationContext.jsx';
import { zones, byId } from '../sim/network.js';
import { Card, PageIntro, Status, Tabs } from '../components/ui.jsx';
import { TimeChart, SERIES } from '../components/charts.jsx';
import { pressureKind } from './Overview.jsx';
import AssetIcon from '../components/icons/AssetIcon.jsx';
import { Activity, Gauge } from 'lucide-react';
import { f0, f1 } from '../utils/format.js';

const SCENARIOS = [
  { label: 'Normal', value: 1 },
  { label: 'Hot dry spell +12 %', value: 1.12 },
  { label: 'Public holiday −10 %', value: 0.9 },
  { label: 'Major event +20 %', value: 1.2 },
];

function stats(history, key) {
  const v = history.slice(-288).map((h) => h[key]).filter(Number.isFinite);
  if (!v.length) return { min: NaN, max: NaN, avg: NaN, compliance: NaN };
  const avg = v.reduce((a, b) => a + b, 0) / v.length;
  return { min: Math.min(...v), max: Math.max(...v), avg, compliance: (v.filter((x) => x >= 10).length / v.length) * 100 };
}

export default function Monitoring() {
  const { sim, actions } = useSim();
  const [zid, setZid, raw] = useAssetParam(zones, zones[0].id);
  useScrollToDetail(raw);
  const z = byId[zid];
  const zs = sim.zones[zid];
  const rows = useMemo(() => zones.map((x) => ({ z: x, p: stats(sim.history, `${x.id}:p`), q: stats(sim.history, `${x.id}:q`) })), [sim.history]);

  return (
    <>
      <PageIntro
        title="Pressure & flow monitoring"
        icon="sensor"
        right={
          <>
            <span className="small muted">Demand scenario</span>
            <select value={sim.scenario.demandFactor} onChange={(e) => actions.setScenario({ demandFactor: Number(e.target.value) })} aria-label="Demand scenario">
              {SCENARIOS.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </>
        }
      >
        Each district metered area (DMA) has an inlet flow meter and a critical-point pressure logger. The twin computes
        what each meter should read from the demand model and hydraulics; the gap between measured and expected is what
        exposes leaks and abnormal use.
      </PageIntro>

      <Card icon="sensor" title="DMA pressure summary" sub="Last 24 h, 5-minute samples · service level target ≥ 10 m at the critical point" flush>
        <div className="table-wrap">
          <table className="t">
            <thead>
              <tr>
                <th>DMA</th><th className="num">Now m</th><th className="num">Min m</th><th className="num">Avg m</th><th className="num">Max m</th>
                <th className="num">≥ 10 m</th><th className="num">Inflow now</th><th className="num">Peak inflow</th><th className="num">Night min</th><th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ z: x, p, q }) => {
                const xs = sim.zones[x.id];
                const [k, label] = pressureKind(xs.pressure);
                return (
                  <tr key={x.id} className={`clickable ${x.id === zid ? 'selected' : ''}`} onClick={() => setZid(x.id)}>
                    <td><span className="cell-icon"><AssetIcon id={x.id} size={16} />{x.name}</span></td>
                    <td className="num">{f1(xs.meterPressure)}</td>
                    <td className="num">{f1(p.min)}</td>
                    <td className="num">{f1(p.avg)}</td>
                    <td className="num">{f1(p.max)}</td>
                    <td className="num">{f0(p.compliance)} %</td>
                    <td className="num">{f0(xs.meterFlow)}</td>
                    <td className="num">{f0(q.max)}</td>
                    <td className="num">{f0(q.min)}</td>
                    <td><Status kind={k}>{label}</Status></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <AssetBar id={zid} tabs={zones.map((x) => ({ id: x.id, label: x.name }))} onChange={setZid} TabsComponent={Tabs} />

      <div className="grid g2">
        <Card icon={Activity} title={`${z.name}: inlet flow`} sub={`Measured vs twin expectation, m³/h · now ${f0(zs.meterFlow)} vs ${f0(zs.expected)}`}>
          <TimeChart
            data={sim.history}
            unit="m³/h"
            height={260}
            series={[
              { key: `${zid}:q`, name: 'Measured (meter)', color: 'var(--s1)', type: 'line' },
              { key: `${zid}:e`, name: 'Twin expected', color: 'var(--s2)', type: 'line', dashed: true },
            ]}
          />
        </Card>
        <Card icon={Gauge} title={`${z.name}: critical-point pressure`} sub={`Measured vs twin expectation, m · now ${f1(zs.meterPressure)} vs ${f1(zs.expectedPressure)}`}>
          <TimeChart
            data={sim.history}
            unit="m"
            digits={1}
            height={260}
            series={[
              { key: `${zid}:p`, name: 'Measured (logger)', color: 'var(--s3)', type: 'line' },
              { key: `${zid}:ep`, name: 'Twin expected', color: 'var(--s2)', type: 'line', dashed: true },
            ]}
            refLines={[{ y: 10, label: 'Min service 10 m', color: 'rgba(251,179,21,0.7)' }]}
          />
        </Card>
      </div>

      <Card icon="zone" title="Pressure across all DMAs" sub="Critical-point pressure, m, last 48 h">
        <TimeChart
          data={sim.history}
          unit="m"
          digits={1}
          height={280}
          series={zones.map((x, i) => ({ key: `${x.id}:p`, name: x.name, color: SERIES[i], type: 'line' }))}
          refLines={[{ y: 10, label: 'Min service', color: 'rgba(251,179,21,0.7)' }]}
        />
      </Card>
    </>
  );
}
