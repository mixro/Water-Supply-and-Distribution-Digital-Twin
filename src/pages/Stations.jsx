import { useMemo } from 'react';
import { useAssetParam, useScrollToDetail, AssetBar, MapLink } from '../components/assetLinks.jsx';
import { ResponsiveContainer, ComposedChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceDot } from 'recharts';
import { useSim } from '../sim/SimulationContext.jsx';
import { stations, byId } from '../sim/network.js';
import { headloss, pumpEfficiency } from '../sim/hydraulics.js';
import { Card, PageIntro, Status, Tabs } from '../components/ui.jsx';
import { TimeChart, ChartTooltip, Legend, SERIES } from '../components/charts.jsx';
import AssetIcon from '../components/icons/AssetIcon.jsx';
import { LineChart, Gauge, Activity } from 'lucide-react';
import { f0, f1, f2, f3 } from '../utils/format.js';

function staticHead(sim, s) {
  const dest = byId[s.to];
  let suction = s.elevation;
  if (s.from.startsWith('R-')) suction = byId[s.from].elevation + sim.reservoirs[s.from].level;
  return dest.elevation + sim.reservoirs[dest.id].level - suction + (s.boreholeLift ?? 0);
}

function PumpCurves({ sim, s }) {
  const st = sim.stations[s.id];
  const pipe = byId[s.pipeline];
  const Hs = staticHead(sim, s);
  const maxN = s.dutyPumps;
  const qMax = maxN * Math.sqrt((s.H0 * st.speed * st.speed) / s.a) * 1.02;
  const yMax = Math.ceil((s.H0 * 1.05) / 10) * 10;
  const data = useMemo(() => {
    const rows = [];
    for (let i = 0; i <= 60; i++) {
      const Q = (qMax * i) / 60;
      const sys = Hs + headloss(Q, pipe.diameter, pipe.length, pipe.C);
      const r = { Q, sys: sys <= yMax ? sys : null };
      for (let n = 1; n <= maxN; n++) {
        const H = s.H0 * st.speed * st.speed - s.a * Math.pow(Q / n, 2);
        r[`n${n}`] = H > 0 ? H : null;
      }
      rows.push(r);
    }
    return rows;
  }, [qMax, Hs, st.speed, s, pipe, maxN, yMax]);
  const series = [
    ...Array.from({ length: maxN }, (_, i) => ({ key: `n${i + 1}`, name: `${i + 1} pump${i ? 's' : ''} curve`, color: SERIES[i] })),
    { key: 'sys', name: 'System curve', color: 'var(--text)', dashed: true },
  ];
  return (
    <div>
      <Legend series={series} />
      <ResponsiveContainer width="100%" height={280}>
        <ComposedChart data={data} margin={{ top: 8, right: 12, bottom: 18, left: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="Q" type="number" domain={[0, 'dataMax']} tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(0))} tickLine={false} label={{ value: 'Flow (m³/h)', position: 'insideBottom', offset: -10, fill: 'var(--muted)', fontSize: 11 }} />
          <YAxis width={50} tickLine={false} axisLine={false} domain={[0, yMax]} allowDataOverflow label={{ value: 'Head (m)', angle: -90, position: 'insideLeft', fill: 'var(--muted)', fontSize: 11 }} />
          <Tooltip content={<ChartTooltip unit="m" digits={1} labelFmt={(q) => `Q = ${f0(q)} m³/h`} />} />
          {series.map((x) => (
            <Line key={x.key} dataKey={x.key} name={x.name} stroke={x.color} strokeWidth={2} strokeDasharray={x.dashed ? '6 4' : undefined} dot={false} isAnimationActive={false} connectNulls={false} />
          ))}
          {st.flow > 0 && <ReferenceDot x={st.flow} y={st.head} r={7} fill="var(--water)" stroke="var(--panel)" strokeWidth={2} label={{ value: 'Operating point', position: 'top', fill: 'var(--text)', fontSize: 11 }} />}
        </ComposedChart>
      </ResponsiveContainer>
      <div className="tiny muted">
        Static head now {f1(Hs)} m (destination level + elevation difference{s.boreholeLift ? ' + borehole lift' : ''}); friction from Hazen–Williams, DN{pipe.diameter}, {pipe.length} km, C = {pipe.C}.
        {s.vsd && ` Curves drawn at ${f0(st.speed * 100)} % speed (VSD).`}
      </div>
    </div>
  );
}

function EfficiencyCurve({ sim, s }) {
  const st = sim.stations[s.id];
  const data = useMemo(() => {
    const rows = [];
    for (let i = 1; i <= 40; i++) {
      const q = (s.bepQ * 1.8 * i) / 40;
      rows.push({ q, eta: pumpEfficiency(q, s.bepQ, s.etaMax) * 100 });
    }
    return rows;
  }, [s]);
  const qPer = st.running ? st.flow / st.running / st.speed : null;
  return (
    <ResponsiveContainer width="100%" height={200}>
      <ComposedChart data={data} margin={{ top: 8, right: 12, bottom: 18, left: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="q" type="number" domain={[0, 'dataMax']} tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(0))} tickLine={false} label={{ value: 'Flow per pump (m³/h)', position: 'insideBottom', offset: -10, fill: 'var(--muted)', fontSize: 11 }} />
        <YAxis width={50} domain={[30, 90]} tickLine={false} axisLine={false} />
        <Tooltip content={<ChartTooltip unit="%" digits={1} labelFmt={(q) => `Q = ${f0(q)} m³/h per pump`} />} />
        <Line dataKey="eta" name="Pump efficiency" stroke="var(--s3)" strokeWidth={2} dot={false} isAnimationActive={false} />
        {qPer > 0 && <ReferenceDot x={qPer} y={st.eta * 100} r={6} fill="var(--water)" stroke="var(--panel)" strokeWidth={2} />}
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export default function Stations() {
  const { sim, actions } = useSim();
  const [id, setId, raw] = useAssetParam(stations, stations[0].id);
  useScrollToDetail(raw);
  const s = byId[id];
  const st = sim.stations[id];

  return (
    <>
      <PageIntro title="Pumping stations" icon="pump">
        Pump curves, system curves and live operating points for every high-lift, booster and borehole station. Pumps
        rotate duty by running hours; override any pump to ON or OFF to test the effect on storage and energy.
      </PageIntro>

      <Card flush>
        <div className="table-wrap">
          <table className="t">
            <thead>
              <tr><th>Station</th><th>Type</th><th>Running</th><th className="num">Flow m³/h</th><th className="num">Head m</th><th className="num">η</th><th className="num">kW</th><th className="num">kWh/m³</th><th>Status</th></tr>
            </thead>
            <tbody>
              {stations.map((x) => {
                const xs = sim.stations[x.id];
                const faults = xs.pumps.filter((p) => p.fault).length;
                return (
                  <tr key={x.id} className={`clickable ${x.id === id ? 'selected' : ''}`} onClick={() => setId(x.id)}>
                    <td><span className="cell-icon"><AssetIcon name="pump" size={16} spin={xs.running > 0} />{x.name}</span></td>
                    <td className="muted">{x.kind}{x.vsd ? ' · VSD' : ''}</td>
                    <td className="mono">{xs.running}/{x.pumpCount}</td>
                    <td className="num">{f0(xs.flow)}</td>
                    <td className="num">{f1(xs.head)}</td>
                    <td className="num">{xs.flow ? `${f0(xs.eta * 100)} %` : '–'}</td>
                    <td className="num">{f0(xs.powerKw)}</td>
                    <td className="num">{xs.flow ? f3(xs.kwhPerM3) : '–'}</td>
                    <td>{faults ? <Status kind="crit">{faults} pump fault{faults > 1 ? 's' : ''}</Status> : xs.running ? <Status kind="good">Pumping</Status> : <Status kind="neutral">Standby</Status>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <AssetBar id={id} tabs={stations.map((x) => ({ id: x.id, label: x.short }))} onChange={setId} TabsComponent={Tabs} />

      <div className="grid g2">
        <Card icon={LineChart} title="Pump and system curves" sub={`${s.name} · ${s.pumpCount} × ${s.motorKw} kW pumps, ${s.dutyPumps} duty`}>
          <PumpCurves sim={sim} s={s} />
        </Card>
        <Card icon={Gauge} title="Pump efficiency curve" sub={`Best efficiency ${f0(s.etaMax * 100)} % at ${f0(s.bepQ)} m³/h per pump`}>
          <EfficiencyCurve sim={sim} s={s} />
          <div className="grid g3 pump-grid" style={{ gap: 10, marginTop: 10 }}>
            {[
              ['Flow', `${f0(st.flow)} m³/h`],
              ['Power', `${f0(st.powerKw)} kW`],
              ['Specific energy', `${f3(st.kwhPerM3)} kWh/m³`],
              ['Suction', `${f1(st.suctionP)} m`],
              ['Discharge head', `${f1(st.dischargeP)} m`],
              ['Destination', byId[s.to].short],
            ].map(([k, v]) => (
              <div key={k}>
                <div className="tiny muted">{k}</div>
                <div className="mono small">{v}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card icon="pump" title="Pump sets" sub="Condition monitoring and operator overrides">
        <div className="row wrap" style={{ gap: 12, alignItems: 'stretch' }}>
          {st.pumps.map((p) => (
            <div key={p.id} className="pump-chip">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong className="cell-icon"><AssetIcon name="pump" size={18} spin={p.running} />{p.label}</strong>
                {p.fault ? <Status kind="crit">Fault</Status> : p.running ? <Status kind="good">Running</Status> : <Status kind="neutral">Standby</Status>}
              </div>
              {p.fault && <div className="tiny" style={{ color: 'var(--crit-text)' }}>{p.faultReason}</div>}
              <div className="tiny muted">Run hours <span className="mono" style={{ color: 'var(--text)' }}>{f0(p.hours)}</span></div>
              <div className="tiny muted">Starts <span className="mono" style={{ color: 'var(--text)' }}>{f0(p.starts)}</span></div>
              <div className="tiny muted">Vibration <span className="mono" style={{ color: p.vibration > 4.5 ? 'var(--warn)' : 'var(--text)' }}>{f2(p.vibration)} mm/s</span></div>
              <div className="tiny muted">Bearing temp <span className="mono" style={{ color: p.bearingTemp > 75 ? 'var(--warn)' : 'var(--text)' }}>{f1(p.bearingTemp)} °C</span></div>
              <div className="seg" style={{ marginTop: 4 }}>
                {['auto', 'on', 'off'].map((m) => (
                  <button key={m} className={p.mode === m ? 'on' : ''} style={{ height: 26, fontSize: 11, flex: 1 }} onClick={() => actions.setPumpMode(id, p.id, m)}>
                    {m.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid g2">
        <Card icon={Activity} title="Station flow" sub="m³/h, last 48 h">
          <TimeChart data={sim.history} unit="m³/h" height={210} series={[{ key: `${id}:q`, name: 'Flow', color: 'var(--s1)', type: 'area' }]} />
        </Card>
        <Card icon="energy" tone="energy" title="Specific energy" sub="kWh per m³ pumped, last 48 h">
          <TimeChart data={sim.history} unit="kWh/m³" digits={3} height={210} series={[{ key: `${id}:sec`, name: 'kWh/m³', color: 'var(--s7)', type: 'line' }]} />
        </Card>
      </div>
    </>
  );
}
