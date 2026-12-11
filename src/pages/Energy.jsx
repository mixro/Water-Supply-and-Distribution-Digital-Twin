import { useMemo, useState } from 'react';
import { Zap, Gauge, Coins, Clock, Leaf, Calculator as CalcIcon, BookOpen, PieChart } from 'lucide-react';
import { useSim } from '../sim/SimulationContext.jsx';
import { stations, TARIFF } from '../sim/network.js';
import { Card, Kpi, PageIntro, Status } from '../components/ui.jsx';
import { TimeChart, SERIES } from '../components/charts.jsx';
import EnergyByZone from '../components/EnergyByZone.jsx';
import { zoneEnergy, energyBreakdown, idealKwhPerM3 } from '../sim/analytics.js';
import { hourOf, fmtDay } from '../sim/time.js';
import AssetIcon from '../components/icons/AssetIcon.jsx';
import { f0, f1, f2, f3, compact, tzs } from '../utils/format.js';

/** Grid emission factor used for an indicative CO₂ figure (assumed, kg CO₂ per kWh). */
const EMISSION_FACTOR = 0.45;

function peakAreas(history) {
  const areas = [];
  let start = null;
  for (const h of history) {
    const hr = hourOf(h.t);
    const peak = hr >= 18 && hr < 22;
    if (peak && start == null) start = h.t;
    if (!peak && start != null) {
      areas.push({ x1: start, x2: h.t });
      start = null;
    }
  }
  if (start != null && history.length) areas.push({ x1: start, x2: history[history.length - 1].t });
  return areas.map((a) => ({ ...a, fill: 'rgba(220,60,61,0.07)', stroke: 'none', ifOverflow: 'hidden' }));
}

function Calculator() {
  const [q, setQ] = useState(1000);
  const [h, setH] = useState(80);
  const [eta, setEta] = useState(75);
  const [motor, setMotor] = useState(95);
  const ideal = idealKwhPerM3(h);
  const sec = ideal / ((eta / 100) * (motor / 100));
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="grid g2" style={{ gap: 10 }}>
        <label className="field">Flow Q (m³/h)<input type="number" value={q} min="1" onChange={(e) => setQ(Number(e.target.value))} /></label>
        <label className="field">Total head H (m)<input type="number" value={h} min="1" onChange={(e) => setH(Number(e.target.value))} /></label>
        <label className="field">Pump efficiency (%)<input type="number" value={eta} min="10" max="95" onChange={(e) => setEta(Number(e.target.value))} /></label>
        <label className="field">Motor efficiency (%)<input type="number" value={motor} min="50" max="99" onChange={(e) => setMotor(Number(e.target.value))} /></label>
      </div>
      <div className="disclaimer mono" style={{ fontSize: 12.5, lineHeight: 1.7 }}>
        E = ρ·g·H / (3.6×10⁶ · η<sub>pump</sub> · η<sub>motor</sub>)
        <br />= 1000 × 9.81 × {h} / (3.6×10⁶ × {(eta / 100).toFixed(2)} × {(motor / 100).toFixed(2)})
        <br />= <strong style={{ color: 'var(--text)' }}>{f3(sec)} kWh/m³</strong> (ideal {f3(ideal)} kWh/m³)
      </div>
      <div className="row wrap small">
        <span>Power: <strong className="mono">{f0(sec * q)} kW</strong></span>
        <span className="muted">·</span>
        <span>Daily energy: <strong className="mono">{compact(sec * q * 24)} kWh</strong></span>
        <span className="muted">·</span>
        <span>Normalised: <strong className="mono">{f3((sec / h) * 100)} kWh/m³/100 m</strong></span>
      </div>
    </div>
  );
}

export default function Energy() {
  const { sim, actions } = useSim();
  const T = sim.totals;
  const today = sim.today;
  const b = energyBreakdown(sim);
  const zoneRows = zoneEnergy(sim);
  const areas = useMemo(() => peakAreas(sim.history), [sim.history]);
  const tariffMode = sim.scenario.energyMode === 'tariff';

  const pumpWeighted = stations.reduce(
    (acc, s) => {
      const st = sim.stations[s.id];
      if (st.flow > 0) {
        acc.hyd += (1000 * 9.81 * (st.flow / 3600) * st.head) / 1000;
        acc.el += st.powerKw;
      }
      return acc;
    },
    { hyd: 0, el: 0 },
  );
  const wireToWater = pumpWeighted.el ? (pumpWeighted.hyd / pumpWeighted.el) * 100 : 0;
  const days = [...sim.daily, today].filter(Boolean).slice(-8).reverse();

  return (
    <>
      <PageIntro
        title="Energy & kWh per cubic metre"
        icon="energy"
        tone="energy"
        right={
          <>
            <span className="small muted">Pump scheduling</span>
            <div className="seg">
              <button className={!tariffMode ? 'on' : ''} onClick={() => actions.setScenario({ energyMode: 'level' })}>Level control</button>
              <button className={tariffMode ? 'on' : ''} onClick={() => actions.setScenario({ energyMode: 'tariff' })}>Tariff-aware</button>
            </div>
          </>
        }
      >
        Every kilowatt-hour drawn by intakes, treatment processes and pumps, divided by the water that actually reaches
        customers. Switch to tariff-aware scheduling to pre-fill reservoirs off-peak and rest pumps during the evening peak.
      </PageIntro>

      <div className="kpis">
        <Kpi hero icon={Zap} label="kWh/m³ delivered (24 h)" value={f3(sim.rolling.kwhPerM3)} foot={`Today so far ${f3(today?.kwhPerM3)} · now ${f2(T.kwhPerM3)}`} />
        <Kpi icon="plant" label="kWh/m³ produced (now)" value={f3(T.kwhPerM3Produced)} foot="Per m³ leaving the treatment works" />
        <Kpi icon={Gauge} label="Wire-to-water efficiency" value={f1(wireToWater)} unit="%" foot="Hydraulic ÷ electrical power, running pumps" />
        <Kpi icon={Clock} label="Energy today" value={compact(today?.energyKwh ?? 0)} unit="kWh" foot={`${f0(((today?.peakKwh ?? 0) / Math.max(1, today?.energyKwh ?? 1)) * 100)} % in peak tariff hours`} />
        <Kpi icon={Coins} label="Energy cost today" value={tzs(today?.cost ?? 0)} foot={`Now ${tzs(T.costPerHour)}/h · ${T.tariff.name}`} />
        <Kpi icon={Leaf} label="Indicative CO₂ today" value={f1(((today?.energyKwh ?? 0) * EMISSION_FACTOR) / 1000)} unit="t" foot={`Assumed ${EMISSION_FACTOR} kg CO₂/kWh grid factor`} />
      </div>

      <div className="grid g-main-side">
        <Card icon="pump" title="Electrical load by pumping station" sub="Stacked, last 48 h · shaded bands are peak-tariff hours (18:00–22:00)">
          <TimeChart
            data={sim.history}
            unit="kW"
            height={280}
            stacked
            refAreas={areas}
            series={stations.map((s, i) => ({ key: `${s.id}:kw`, name: s.short, color: SERIES[i], type: 'area' }))}
          />
        </Card>
        <Card icon={PieChart} tone="energy" title="Where the energy goes" sub="Current electrical load by stage">
          <div className="col" style={{ gap: 12 }}>
            {[
              ['High-lift & borehole pumping', b.highlift, 'var(--s7)'],
              ['Raw-water intake', b.intake, 'var(--s1)'],
              ['Treatment process', b.treatment, 'var(--s3)'],
              ['Booster pumping', b.booster, 'var(--s4)'],
            ].map(([k, v, c]) => (
              <div key={k}>
                <div className="row small" style={{ justifyContent: 'space-between', marginBottom: 4 }}>
                  <span className="row" style={{ gap: 6 }}><span className="swatch" style={{ background: c }} />{k}</span>
                  <span className="mono">{f0(v)} kW · {b.total ? f0((v / b.total) * 100) : 0} %</span>
                </div>
                <div className="meter"><span style={{ width: `${b.total ? (v / b.total) * 100 : 0}%`, background: c }} /></div>
              </div>
            ))}
            <div className="disclaimer">
              Tariff bands (assumed, TZS/kWh):{' '}
              {TARIFF.bands.slice(0, 3).map((t) => `${t.name} ${t.rate}`).join(' · ')}. Current band: <strong>{T.tariff.name}</strong>.
            </div>
          </div>
        </Card>
      </div>

      <Card icon={Gauge} title="Pumping station performance" sub="Live operating point and specific energy" flush>
        <div className="table-wrap">
          <table className="t">
            <thead>
              <tr>
                <th>Station</th><th>Pumps</th><th className="num">Flow m³/h</th><th className="num">Head m</th><th className="num">η pump</th>
                <th className="num">Power kW</th><th className="num">kWh/m³</th><th className="num">kWh/m³/100 m</th><th className="num">Ideal kWh/m³</th><th>Rating</th>
              </tr>
            </thead>
            <tbody>
              {stations.map((s) => {
                const st = sim.stations[s.id];
                const norm = st.head > 0 && st.flow > 0 ? (st.kwhPerM3 / st.head) * 100 : null;
                const kind = norm == null ? ['neutral', 'Idle'] : norm < 0.4 ? ['good', 'Efficient'] : norm < 0.5 ? ['warn', 'Fair'] : ['serious', 'Review'];
                return (
                  <tr key={s.id}>
                    <td><span className="cell-icon"><AssetIcon name="pump" size={16} spin={st.running > 0} />{s.name}</span></td>
                    <td className="mono">{st.running}/{s.pumpCount}</td>
                    <td className="num">{f0(st.flow)}</td>
                    <td className="num">{f1(st.head)}</td>
                    <td className="num">{st.flow ? `${f0(st.eta * 100)} %` : '–'}</td>
                    <td className="num">{f0(st.powerKw)}</td>
                    <td className="num">{st.flow ? f3(st.kwhPerM3) : '–'}</td>
                    <td className="num">{norm != null ? f3(norm) : '–'}</td>
                    <td className="num">{st.flow ? f3(idealKwhPerM3(st.head)) : '–'}</td>
                    <td><Status kind={kind[0]}>{kind[1]}</Status></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="tiny muted" style={{ padding: '0 16px 14px' }}>
          The theoretical minimum to lift 1 m³ by 100 m is 0.272 kWh. Normalised values under 0.40 kWh/m³/100 m indicate a well-matched pump set.
        </div>
      </Card>

      <div className="grid g2">
        <Card icon="zone" title="Energy per m³ delivered, by district" sub="Supply-path energy grossed up for losses (48 h average)">
          <EnergyByZone rows={zoneRows} height={250} />
        </Card>
        <Card icon={CalcIcon} title="Specific energy calculator" sub="Energy to pump one cubic metre against a given head">
          <Calculator />
        </Card>
      </div>

      <Card icon={BookOpen} title="Daily energy ledger" flush>
        <div className="table-wrap">
          <table className="t">
            <thead>
              <tr><th>Day</th><th className="num">Energy kWh</th><th className="num">Produced m³</th><th className="num">Delivered m³</th><th className="num">Lost m³</th><th className="num">kWh/m³ delivered</th><th className="num">Cost (TZS)</th></tr>
            </thead>
            <tbody>
              {days.map((d) => (
                <tr key={d.day}>
                  <td>{fmtDay(new Date(d.day + 'T12:00:00Z').getTime())}{d === today && <span className="badge info" style={{ marginLeft: 8 }}>So far</span>}</td>
                  <td className="num">{f0(d.energyKwh)}</td>
                  <td className="num">{f0(d.produced)}</td>
                  <td className="num">{f0(d.delivered)}</td>
                  <td className="num">{f0(d.lost)}</td>
                  <td className="num">{f3(d.kwhPerM3)}</td>
                  <td className="num">{compact(d.cost, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
