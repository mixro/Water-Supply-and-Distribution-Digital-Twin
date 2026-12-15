import { useAssetParam, useScrollToDetail, AssetBar, MapLink } from '../components/assetLinks.jsx';
import { useSim } from '../sim/SimulationContext.jsx';
import { plants, byId } from '../sim/network.js';
import { Card, PageIntro, Status, Meter, Tabs } from '../components/ui.jsx';
import { TimeChart } from '../components/charts.jsx';
import AssetIcon from '../components/icons/AssetIcon.jsx';
import { Workflow, SlidersHorizontal, Activity, FlaskConical } from 'lucide-react';
import { f0, f1, f2, compact } from '../utils/format.js';

const PROCESS = {
  surface: ['Intake & screening', 'Coagulation (alum)', 'Flocculation', 'Sedimentation', 'Rapid gravity filtration', 'Chlorination', 'Clear-water well'],
  ground: ['Borehole pumps', 'Collector main', 'Cascade aeration', 'Pressure filtration', 'Chlorination', 'Clear-water tank'],
};

// Indicative limits used for status colouring (drinking-water guideline style values)
function qualityStatus(param, v) {
  if (param === 'turbidity') return v <= 1 ? ['good', 'Within target'] : v <= 5 ? ['warn', 'Above target'] : ['crit', 'Out of limit'];
  if (param === 'chlorine') return v >= 0.5 && v <= 1.5 ? ['good', 'Within target'] : ['warn', 'Adjust dosing'];
  if (param === 'ph') return v >= 6.5 && v <= 8.5 ? ['good', 'Within range'] : ['crit', 'Out of range'];
  return ['neutral', ''];
}

function ProcessTrain({ steps, active }) {
  return (
    <div className="process">
      {steps.map((s, i) => (
        <div key={s} className={`process-step ${active ? 'on' : ''}`} style={{ animationDelay: `${i * 0.25}s` }}>
          <span className="process-idx">{i + 1}</span>
          <span>{s}</span>
        </div>
      ))}
    </div>
  );
}

export default function Plants() {
  const { sim, actions } = useSim();
  const [id, setId, raw] = useAssetParam(plants, plants[0].id);
  useScrollToDetail(raw);
  const p = byId[id];
  const ps = sim.plants[id];
  const avail = sim.scenario.plantAvailability[id];
  const total = plants.reduce((a, x) => a + sim.plants[x.id].production, 0);
  const capacity = plants.reduce((a, x) => a + x.capacityM3d / 24, 0);

  return (
    <>
      <PageIntro title="Treatment plants" icon="plant">
        Production, capacity headroom, process energy and finished-water quality at each source works. Reduce a plant’s
        availability to rehearse a raw-water shortage or a process outage and watch storage respond across the network.
      </PageIntro>

      <div className="grid g4">
        {plants.map((x) => {
          const s = sim.plants[x.id];
          return (
            <button key={x.id} className={`card plant-card ${x.id === id ? 'selected' : ''}`} onClick={() => setId(x.id)}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong className="cell-icon"><AssetIcon id={x.id} size={18} />{x.name}</strong>
                {s.production > 0 ? <Status kind="good">Producing</Status> : <Status kind="neutral">Idle</Status>}
              </div>
              <div className="mono" style={{ fontSize: 22, margin: '8px 0 2px' }}>
                {f0(s.production)} <span className="small muted">m³/h</span>
              </div>
              <Meter value={s.utilisation} />
              <div className="tiny muted" style={{ marginTop: 5 }}>
                {f0(s.utilisation * 100)} % of {compact(x.capacityM3d)} m³/day · {x.source}
              </div>
            </button>
          );
        })}
      </div>
      <div className="small muted">
        Combined output {f0(total)} m³/h of {f0(capacity)} m³/h installed ({f0((total / capacity) * 100)} %).
      </div>

      <AssetBar id={id} tabs={plants.map((x) => ({ id: x.id, label: x.short }))} onChange={setId} TabsComponent={Tabs} />

      <div className="grid g-main-side">
        <Card icon={Workflow} title={`${p.name} · process train`} sub={`${p.type} · commissioned ${p.commissioned}`}>
          <ProcessTrain steps={p.id === 'WTP-KB' ? PROCESS.ground : PROCESS.surface} active={ps.production > 0} />
          <div className="grid g3" style={{ marginTop: 16, gap: 12 }}>
            {[
              ['Raw-water turbidity', `${f1(ps.rawTurbidity)} NTU`, null],
              ['Treated turbidity', `${f2(ps.turbidity)} NTU`, qualityStatus('turbidity', ps.turbidity)],
              ['Free chlorine', `${f2(ps.chlorine)} mg/L`, qualityStatus('chlorine', ps.chlorine)],
              ['pH', f2(ps.ph), qualityStatus('ph', ps.ph)],
              ['Coagulant dose', p.id === 'WTP-KB' ? 'n/a' : `${f1(ps.alumDose)} mg/L`, null],
              ['Process + intake power', `${f0(ps.processKw + ps.intakeKw)} kW`, null],
            ].map(([k, v, st]) => (
              <div key={k} className="card" style={{ padding: 12, background: 'var(--panel-2)' }}>
                <div className="tiny muted">{k}</div>
                <div className="mono" style={{ fontSize: 18, margin: '4px 0' }}>{v}</div>
                {st && <Status kind={st[0]}>{st[1]}</Status>}
              </div>
            ))}
          </div>
        </Card>
        <Card icon={SlidersHorizontal} title="Operations" sub="Scenario controls for this works">
          <div className="col" style={{ gap: 14 }}>
            <label className="field">
              Availability: {f0(avail * 100)} % ({f0((p.capacityM3d / 24) * avail)} m³/h deliverable)
              <input type="range" min="0.3" max="1" step="0.05" value={avail} onChange={(e) => actions.setPlantAvailability(id, Number(e.target.value))} />
            </label>
            <div className="row wrap">
              <button className="btn sm" onClick={() => actions.setPlantAvailability(id, 0.6)}>Low river flow (60 %)</button>
              <button className="btn sm" onClick={() => actions.setPlantAvailability(id, 0.4)}>Filter outage (40 %)</button>
              <button className="btn sm primary" onClick={() => actions.setPlantAvailability(id, 1)}>Restore 100 %</button>
            </div>
            <div className="table-wrap"><table className="t">
              <tbody>
                <tr><td className="muted">Delivers to</td><td>{byId[byId[p.station].to].name}</td></tr>
                <tr><td className="muted">Clear-water pumps</td><td>{byId[p.station].name}</td></tr>
                <tr><td className="muted">Process energy</td><td className="mono">{f2(p.processKwhPerM3)} kWh/m³</td></tr>
                <tr><td className="muted">Intake energy</td><td className="mono">{f2(p.intakeKwhPerM3)} kWh/m³</td></tr>
                <tr><td className="muted">Design capacity</td><td className="mono">{f0(p.capacityM3d)} m³/day</td></tr>
              </tbody>
            </table></div>
          </div>
        </Card>
      </div>

      <div className="grid g2">
        <Card icon={Activity} title="Production" sub="m³/h, last 48 h">
          <TimeChart
            data={sim.history}
            unit="m³/h"
            height={230}
            series={[{ key: `${id}:q`, name: 'Output', color: 'var(--s1)', type: 'area' }]}
            refLines={[{ y: (p.capacityM3d / 24) * avail, label: 'Available capacity', color: 'rgba(251,179,21,0.7)' }]}
          />
        </Card>
        <Card icon={FlaskConical} tone="good" title="Turbidity" sub="Raw vs treated water, NTU (separate scales)">
          <div className="grid g2" style={{ gap: 10 }}>
            <TimeChart data={sim.history} unit="NTU" digits={1} height={210} series={[{ key: `${id}:raw`, name: 'Raw water', color: 'var(--s4)', type: 'line' }]} />
            <TimeChart data={sim.history} unit="NTU" digits={2} height={210} series={[{ key: `${id}:turb`, name: 'Treated', color: 'var(--s3)', type: 'line' }]} refLines={[{ y: 1, label: 'Target 1 NTU' }]} />
          </div>
        </Card>
      </div>
    </>
  );
}
