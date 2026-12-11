import { useMemo, useState } from 'react';
import { Droplets, Siren, Wrench, Timer, Coins, Percent } from 'lucide-react';
import { useSim } from '../sim/SimulationContext.jsx';
import { zones, pipelines, byId } from '../sim/network.js';
import { Card, Kpi, PageIntro, Status, Tabs } from '../components/ui.jsx';
import { TimeChart, SERIES } from '../components/charts.jsx';
import { hourOf, fmtDateTime } from '../sim/time.js';
import { ClipboardList, MoonStar, Activity } from 'lucide-react';
import { f0, f1, compact, tzs, duration } from '../utils/format.js';

/** Assumed marginal cost of producing and pumping 1 m³ (energy + chemicals), TZS. Illustrative. */
const COST_PER_M3 = 420;
const TRANSMISSION = pipelines.filter((p) => p.role === 'Transmission' || p.role === 'Rising main');

const STATUS = {
  undetected: ['neutral', 'Not yet detected'],
  detected: ['crit', 'Detected'],
  repairing: ['warn', 'Crew on site'],
  repaired: ['good', 'Repaired'],
};

/** Minimum night flow (02:00–04:00) over the most recent night in the history. */
function mnf(history, zid) {
  const night = history.filter((h) => {
    const hr = hourOf(h.t);
    return hr >= 2 && hr < 4;
  });
  const lastNight = night.slice(-24);
  if (!lastNight.length) return null;
  let minQ = Infinity;
  let legit = 0;
  for (const h of lastNight) {
    if (h[`${zid}:q`] < minQ) {
      minQ = h[`${zid}:q`];
      legit = h[`${zid}:c`];
    }
  }
  return { mnf: minQ, legit, leakage: minQ - legit };
}

function InjectForm() {
  const { actions } = useSim();
  const [target, setTarget] = useState('Z-ILA');
  const [rate, setRate] = useState(150);
  return (
    <div className="col" style={{ gap: 10 }}>
      <label className="field">
        Location
        <select value={target} onChange={(e) => setTarget(e.target.value)}>
          <optgroup label="Distribution areas (DMA bursts)">
            {zones.map((z) => <option key={z.id} value={z.id}>{z.name} DMA</option>)}
          </optgroup>
          <optgroup label="Transmission & rising mains">
            {TRANSMISSION.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </optgroup>
        </select>
      </label>
      <label className="field">
        Leak size: {rate} m³/h
        <input type="range" min="30" max="600" step="10" value={rate} onChange={(e) => setRate(Number(e.target.value))} />
      </label>
      <button className="btn danger" onClick={() => actions.createLeak({ target, rate, cause: 'Operator-injected burst' })}>
        <Droplets /> Inject leak
      </button>
      <div className="tiny muted">
        The detector does not know where you put it. Watch the flow balance or DMA residual cross its threshold, then
        dispatch a crew.
      </div>
    </div>
  );
}

export default function Leakage() {
  const { sim, actions } = useSim();
  const [showTruth, setShowTruth] = useState(false);
  const [zid, setZid] = useState(() => sim.leaks.find((l) => l.type === 'dma' && l.status !== 'repaired' && l.status !== 'undetected')?.target ?? 'Z-ILA');
  const [pid, setPid] = useState(() => sim.leaks.find((l) => l.type === 'transmission' && l.status !== 'repaired' && l.status !== 'undetected')?.target ?? 'PL-01');
  const leaks = sim.leaks.filter((l) => showTruth || l.status !== 'undetected');
  const open = sim.leaks.filter((l) => l.status === 'detected');
  const repairing = sim.leaks.filter((l) => l.status === 'repairing');
  const detectedAll = sim.leaks.filter((l) => l.detected);
  const avgDetect = detectedAll.length ? detectedAll.reduce((a, l) => a + (l.detected - l.started), 0) / detectedAll.length : NaN;
  const lostToday = sim.today?.lost ?? 0;
  const mnfRows = useMemo(() => zones.map((z) => ({ z, m: mnf(sim.history, z.id) })), [sim.history]);
  const z = byId[zid];
  const residualThreshold = Math.max(0.03 * sim.zones[zid].expected, 30);
  const pThreshold = Math.max(0.02 * sim.pipelines[pid].flow, 25);

  return (
    <>
      <PageIntro
        title="Leakage detection"
        icon="leak"
        tone="crit"
        right={
          <>
            <label className="row small" style={{ gap: 6 }}>
              <input type="checkbox" checked={sim.scenario.autoLeaks} onChange={(e) => actions.setScenario({ autoLeaks: e.target.checked })} />
              Random bursts
            </label>
            <label className="row small" style={{ gap: 6 }}>
              <input type="checkbox" checked={showTruth} onChange={(e) => setShowTruth(e.target.checked)} />
              Show ground truth
            </label>
          </>
        }
      >
        Three complementary detectors run continuously: flow balance between the inlet and outlet meters of every
        transmission main, DMA inflow against the twin’s expected demand (a smoothed CUSUM-style residual), and minimum
        night flow analysis when legitimate use is lowest.
      </PageIntro>

      <div className="kpis">
        <Kpi icon={Siren} tone="crit" label="Leaks awaiting action" value={open.length} foot="Detected, crew not yet dispatched" />
        <Kpi icon={Wrench} tone="warn" label="Repairs in progress" value={repairing.length} foot={`${sim.leaks.filter((l) => l.status === 'repaired').length} repaired this session`} />
        <Kpi icon={Timer} label="Mean time to detect" value={Number.isFinite(avgDetect) ? duration(avgDetect) : '–'} foot={`${detectedAll.length} detections`} />
        <Kpi icon="leak" tone="crit" label="Water lost today" value={compact(lostToday)} unit="m³" foot="Background leakage + bursts" />
        <Kpi icon={Coins} label="Value of water lost today" value={tzs(lostToday * COST_PER_M3)} foot={`At an assumed TZS ${COST_PER_M3}/m³ marginal cost`} />
        <Kpi icon={Percent} label="NRW (24 h)" value={f1(sim.rolling.nrwPct)} unit="%" foot="Share of supplied water not reaching customers" />
      </div>

      <div className="grid g-main-side">
        <Card icon={ClipboardList} title="Leak incidents" flush>
          {leaks.length === 0 ? (
            <div className="empty">No leaks detected yet. Inject one or wait for a random burst.</div>
          ) : (
            <div className="table-wrap">
              <table className="t">
                <thead>
                  <tr><th>ID</th><th>Location</th><th>Detected by</th><th className="num">Est. m³/h</th>{showTruth && <th className="num">True m³/h</th>}<th className="num">Lost m³</th><th>Time to detect</th><th>Status</th><th /></tr>
                </thead>
                <tbody>
                  {leaks.map((l) => {
                    const [k, label] = STATUS[l.status];
                    return (
                      <tr key={l.id}>
                        <td className="mono" style={{ whiteSpace: 'nowrap' }}>{l.id}</td>
                        <td>
                          {byId[l.target].name}
                          {l.estimate?.chainage != null && <div className="tiny muted">near km {f1(l.estimate.chainage)} of {byId[l.target].length}</div>}
                        </td>
                        <td className="small muted" style={{ maxWidth: 240 }}>{l.method ?? '–'}</td>
                        <td className="num">{l.estimate ? f0(l.estimate.rate) : '–'}</td>
                        {showTruth && <td className="num">{f0(l.rate)}</td>}
                        <td className="num">{f0(l.lostM3)}</td>
                        <td className="small">{l.detected ? duration(l.detected - l.started) : '–'}</td>
                        <td><Status kind={k}>{label}</Status></td>
                        <td>
                          {l.status === 'detected' && (
                            <button className="btn sm primary" onClick={() => actions.dispatchRepair(l.id)}><Wrench /> Dispatch</button>
                          )}
                          {l.status === 'repairing' && <span className="tiny muted">ETA {duration(l.repairDue - sim.time)}</span>}
                          {l.status === 'repaired' && <span className="tiny muted">{fmtDateTime(l.repaired)}</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        <Card icon="leak" tone="crit" title="Leak simulator" sub="Inject a burst to test the detectors">
          <InjectForm />
        </Card>
      </div>

      <div className="grid g2">
        <Card icon="zone" title="DMA residual: measured − expected inflow" sub={`Alarm when the smoothed residual stays above ${f0(residualThreshold)} m³/h for 20 min`}>
          <Tabs tabs={zones.map((x) => ({ id: x.id, label: x.name }))} value={zid} onChange={setZid} />
          <div style={{ marginTop: 10 }}>
            <TimeChart
              data={sim.history}
              unit="m³/h"
              height={220}
              yDomain={['auto', 'auto']}
              series={[{ key: `${zid}:r`, name: `${z.name} residual`, color: 'var(--s5)', type: 'line' }]}
              refLines={[{ y: residualThreshold, label: 'Alarm threshold', color: 'rgba(220,60,61,0.7)' }, { y: 0 }]}
            />
          </div>
        </Card>
        <Card icon="pipe" title="Transmission flow balance: inlet − outlet" sub={`Alarm when imbalance stays above ${f0(pThreshold)} m³/h for 12 min`}>
          <Tabs tabs={TRANSMISSION.map((x) => ({ id: x.id, label: x.id }))} value={pid} onChange={setPid} />
          <div style={{ marginTop: 10 }}>
            <TimeChart
              data={sim.history}
              unit="m³/h"
              height={220}
              yDomain={['auto', 'auto']}
              series={[{ key: `${pid}:imb`, name: byId[pid].name, color: 'var(--s2)', type: 'line' }]}
              refLines={[{ y: pThreshold, label: 'Alarm threshold', color: 'rgba(220,60,61,0.7)' }, { y: 0 }]}
            />
          </div>
        </Card>
      </div>

      <div className="grid g2">
        <Card icon={MoonStar} title="Minimum night flow analysis" sub="Last night, 02:00–04:00 · leakage ≈ MNF − legitimate night use" flush>
          <div className="table-wrap">
            <table className="t">
              <thead>
                <tr><th>DMA</th><th className="num">MNF m³/h</th><th className="num">Legit night use</th><th className="num">Leakage m³/h</th><th className="num">Per connection L/h</th><th className="num">Share of MNF</th></tr>
              </thead>
              <tbody>
                {mnfRows.map(({ z: x, m }) => (
                  <tr key={x.id}>
                    <td>{x.name}</td>
                    <td className="num">{m ? f0(m.mnf) : '–'}</td>
                    <td className="num">{m ? f0(m.legit) : '–'}</td>
                    <td className="num">{m ? f0(m.leakage) : '–'}</td>
                    <td className="num">{m ? f1((m.leakage * 1000) / x.connections) : '–'}</td>
                    <td className="num">{m ? `${f0((m.leakage / m.mnf) * 100)} %` : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card icon={Activity} tone="crit" title="Losses over time" sub="Total leakage and burst flow across the network, m³/h">
          <TimeChart data={sim.history} unit="m³/h" height={240} series={[{ key: 'losses', name: 'Losses', color: SERIES[4], type: 'area' }]} />
        </Card>
      </div>
    </>
  );
}
