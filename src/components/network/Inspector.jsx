import { Droplets, Wrench } from 'lucide-react';
import { byId } from '../../sim/network.js';
import { useSim } from '../../sim/SimulationContext.jsx';
import { Status, Meter } from '../ui.jsx';
import { f0, f1, f2, f3, duration } from '../../utils/format.js';
import { fmtDateTime } from '../../sim/time.js';
import { DetailsLink, MapLink, describeAsset } from '../assetLinks.jsx';

function About({ id }) {
  return <p className="small muted inspector-desc">{describeAsset(id)}</p>;
}

function Footer({ id, links, children }) {
  return (
    <div className="row inspector-links" style={{ marginTop: 12, flexWrap: 'wrap', gap: 8 }}>
      {children}
      {links === 'map' ? <MapLink id={id} /> : <DetailsLink id={id} />}
    </div>
  );
}

function Row({ k, v, unit }) {
  return (
    <div className="row small" style={{ justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px solid var(--row-border)' }}>
      <span className="muted">{k}</span>
      <span className="mono">
        {v}
        {unit && <span className="muted"> {unit}</span>}
      </span>
    </div>
  );
}

function LeakList({ target }) {
  const { sim, actions } = useSim();
  const leaks = sim.leaks.filter((l) => l.target === target && l.status !== 'repaired' && l.status !== 'undetected');
  if (!leaks.length) return null;
  return (
    <div className="col" style={{ gap: 8, marginTop: 10 }}>
      {leaks.map((l) => (
        <div key={l.id} className="card" style={{ padding: 10, borderColor: 'rgba(220,60,61,0.45)' }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <strong className="small">{l.id}</strong>
            <Status kind={l.status === 'repairing' ? 'warn' : 'crit'}>{l.status === 'repairing' ? 'Crew on site' : 'Leak detected'}</Status>
          </div>
          <div className="tiny muted" style={{ margin: '6px 0' }}>
            Est. {f0(l.estimate?.rate)} m³/h{l.estimate?.chainage != null ? ` near km ${f1(l.estimate.chainage)}` : ''} · detected {fmtDateTime(l.detected)}
          </div>
          {l.status === 'detected' ? (
            <button className="btn sm primary" onClick={() => actions.dispatchRepair(l.id)}>
              <Wrench /> Dispatch repair crew
            </button>
          ) : (
            <div className="tiny muted">Repair due in {duration(l.repairDue - sim.time)}</div>
          )}
        </div>
      ))}
    </div>
  );
}

export default function Inspector({ id, links = 'details' }) {
  const { sim, actions } = useSim();
  const a = byId[id];
  if (!a) return null;

  if (id.startsWith('WTP')) {
    const ps = sim.plants[id];
    const avail = sim.scenario.plantAvailability[id];
    return (
      <div>
        <div className="tiny muted">Treatment plant · {a.type}</div>
        <h3 style={{ margin: '2px 0 6px' }}>{a.name}</h3>
        <About id={id} />
        <Row k="Output" v={f0(ps.production)} unit="m³/h" />
        <Row k="Design capacity" v={f0(a.capacityM3d)} unit="m³/day" />
        <Row k="Utilisation" v={f0(ps.utilisation * 100)} unit="%" />
        <Row k="Raw / treated turbidity" v={`${f1(ps.rawTurbidity)} / ${f2(ps.turbidity)}`} unit="NTU" />
        <Row k="Free chlorine" v={f2(ps.chlorine)} unit="mg/L" />
        <Row k="Process + intake power" v={f0(ps.processKw + ps.intakeKw)} unit="kW" />
        <label className="field" style={{ marginTop: 12 }}>
          Plant availability: {f0(avail * 100)} %
          <input type="range" min="0.3" max="1" step="0.05" value={avail} onChange={(e) => actions.setPlantAvailability(id, Number(e.target.value))} />
        </label>
        <Footer id={id} links={links} />
      </div>
    );
  }

  if (id.startsWith('PS')) {
    const st = sim.stations[id];
    return (
      <div>
        <div className="tiny muted">{a.kind} pumping station{a.vsd ? ' · VSD' : ''}</div>
        <h3 style={{ margin: '2px 0 6px' }}>{a.name}</h3>
        <About id={id} />
        <Row k="Flow" v={f0(st.flow)} unit="m³/h" />
        <Row k="Total head" v={f1(st.head)} unit="m" />
        <Row k="Pump efficiency" v={f0(st.eta * 100)} unit="%" />
        <Row k="Electrical power" v={f0(st.powerKw)} unit="kW" />
        <Row k="Specific energy" v={f3(st.kwhPerM3)} unit="kWh/m³" />
        {a.vsd && <Row k="Speed" v={f0(st.speed * 100)} unit="%" />}
        <div className="col" style={{ gap: 6, marginTop: 12 }}>
          {st.pumps.map((p) => (
            <div key={p.id} className="row small" style={{ justifyContent: 'space-between' }}>
              <span className="row" style={{ gap: 8 }}>
                <strong>{p.label}</strong>
                {p.fault ? <Status kind="crit">Fault</Status> : p.running ? <Status kind="good">Running</Status> : <Status kind="neutral">Standby</Status>}
              </span>
              <div className="seg">
                {['auto', 'on', 'off'].map((m) => (
                  <button key={m} className={p.mode === m ? 'on' : ''} style={{ height: 24, fontSize: 11 }} onClick={() => actions.setPumpMode(id, p.id, m)}>
                    {m.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <Footer id={id} links={links} />
      </div>
    );
  }

  if (id.startsWith('R-')) {
    const rs = sim.reservoirs[id];
    return (
      <div>
        <div className="tiny muted">Service reservoir · {a.construction}</div>
        <h3 style={{ margin: '2px 0 6px' }}>{a.name}</h3>
        <About id={id} />
        <Meter value={rs.pct} />
        <Row k="Level" v={`${f2(rs.level)} / ${f1(a.maxLevel)}`} unit="m" />
        <Row k="Volume" v={f0(rs.volume)} unit="m³" />
        <Row k="Inflow / outflow" v={`${f0(rs.inflow)} / ${f0(rs.outflow)}`} unit="m³/h" />
        <Row k="Trend" v={`${rs.trend >= 0 ? '+' : ''}${f2(rs.trend)}`} unit="m/h" />
        <Row k="Time to empty" v={rs.hoursToEmpty != null ? `${f1(rs.hoursToEmpty)} h` : 'Filling'} />
        <Row k="Top water level" v={f0(a.elevation + a.maxLevel)} unit="m a.s.l." />
        <Footer id={id} links={links} />
      </div>
    );
  }

  if (id.startsWith('Z-')) {
    const zs = sim.zones[id];
    return (
      <div>
        <div className="tiny muted">District metered area · {f0(a.connections)} connections</div>
        <h3 style={{ margin: '2px 0 6px' }}>{a.name}</h3>
        <About id={id} />
        <Row k="Inlet flow (meter)" v={f0(zs.meterFlow)} unit="m³/h" />
        <Row k="Twin expected flow" v={f0(zs.expected)} unit="m³/h" />
        <Row k="Customer consumption" v={f0(zs.consumption)} unit="m³/h" />
        <Row k="Background leakage" v={f0(zs.leakage)} unit="m³/h" />
        <Row k="Critical-point pressure" v={f1(zs.pressure)} unit="m" />
        <Row k="Population served" v={f0(a.population)} />
        <Footer id={id} links={links}>
          <button className="btn sm danger" onClick={() => actions.createLeak({ target: id, cause: 'Operator-injected burst' })}>
            <Droplets /> Simulate burst
          </button>
        </Footer>
        <LeakList target={id} />
      </div>
    );
  }

  if (id.startsWith('PL')) {
    const ps = sim.pipelines[id];
    const age = new Date(sim.time).getUTCFullYear() - a.year;
    return (
      <div>
        <div className="tiny muted">{a.role} main · {a.material}</div>
        <h3 style={{ margin: '2px 0 6px' }}>{a.name}</h3>
        <About id={id} />
        <Row k="Flow" v={f0(ps.flow)} unit="m³/h" />
        <Row k="Velocity" v={f2(ps.velocity)} unit="m/s" />
        <Row k="Friction loss" v={f1(ps.headloss)} unit="m" />
        <Row k="Diameter / length" v={`DN${a.diameter} / ${f1(a.length)}`} unit="km" />
        <Row k="Hazen–Williams C" v={a.C} />
        <Row k="Age" v={age} unit="years" />
        {ps.imbalance != null && <Row k="Flow imbalance (in − out)" v={f0(ps.imbalance)} unit="m³/h" />}
        <Footer id={id} links={links}>
          {a.role !== 'Suction' && a.role !== 'Distribution' && (
            <button className="btn sm danger" onClick={() => actions.createLeak({ target: id, cause: 'Operator-injected burst' })}>
              <Droplets /> Simulate leak
            </button>
          )}
        </Footer>
        <LeakList target={id} />
      </div>
    );
  }
  return null;
}

