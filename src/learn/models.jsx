// Interactive teaching models. They call the same hydraulic functions as the live twin where one
// exists, so what students see here matches what the simulation does.
import { useMemo, useState } from 'react';
import { headloss, velocity, operatingPoint, pumpEfficiency, electricalPowerKw } from '../sim/hydraulics.js';
import { DIURNAL, TARIFF, byId } from '../sim/network.js';
import { mulberry32, gaussian } from '../sim/random.js';
import { useSim } from '../sim/SimulationContext.jsx';
import { IconTile } from '../components/ui.jsx';
import { Model, Readouts, Slider, XYPlot } from './parts.jsx';
import { f0, f1, f2 } from '../utils/format.js';

const hourFmt = (h) => `${String(Math.floor(h) % 24).padStart(2, '0')}:00`;

// ---------- 1. the journey ----------
const STAGES = [
  { id: 'source', icon: 'borehole', name: 'Source', text: 'Water is taken from a river or pumped from boreholes. Raw water carries mud, organic matter and microbes, so it is not safe to drink yet.', live: () => ['River water cloudiness (Ruvu Chini)', (s) => `${f0(s.plants['WTP-RC'].rawTurbidity)} NTU`] },
  { id: 'plant', icon: 'plant', name: 'Treatment', text: 'The treatment works removes particles and kills microbes. This is where water becomes safe to drink.', live: () => ['Water being produced', (s) => `${f0(s.totals.production)} m³/h`] },
  { id: 'pump', icon: 'pump', name: 'Pumping', text: 'High-lift pumps push treated water uphill through long transmission mains. Most of the electricity in the system is used here.', live: () => ['Pumping power', (s) => `${f1(s.totals.pumpKw / 1000)} MW`] },
  { id: 'reservoir', icon: 'reservoir', name: 'Storage', text: 'Reservoirs on high ground fill when demand is low and empty when it is high. Their height creates the pressure at the tap.', live: () => ['Storage in use', (s) => `${f0((s.totals.storage / s.totals.storageCap) * 100)} % full`] },
  { id: 'pipe', icon: 'pipe', name: 'Distribution', text: 'Feeder mains and smaller pipes carry water from the reservoirs into each district. Some water leaks out on the way.', live: () => ['Water entering the districts', (s) => `${f0(s.totals.supplied)} m³/h`] },
  { id: 'zone', icon: 'zone', name: 'Customers', text: 'Homes, schools, hospitals and businesses open their taps. Everything before this point exists to serve this moment.', live: () => ['Water reaching customers', (s) => `${f0(s.totals.consumption)} m³/h`] },
];

export function JourneyModel() {
  const { sim } = useSim();
  const [i, setI] = useState(0);
  const st = STAGES[i];
  const [label, read] = st.live();
  return (
    <div className="model">
      <div className="journey" role="group" aria-label="Stages of the water system">
        {STAGES.map((s, k) => (
          <button key={s.id} className={k === i ? 'on' : ''} onClick={() => setI(k)} aria-pressed={k === i}>
            <IconTile icon={s.icon} size={42} />
            <span>{k + 1}. {s.name}</span>
          </button>
        ))}
      </div>
      <div className="journey-detail">
        <p>{st.text}</p>
        <Readouts items={[{ label: `${label}, live`, value: read(sim) }]} />
      </div>
    </div>
  );
}

// ---------- 2. treatment ----------
export function TreatmentModel() {
  const [raw, setRaw] = useState(70);
  const [dose, setDose] = useState(12);
  const [cl, setCl] = useState(0.4);
  const [mins, setMins] = useState(20);
  const need = 8 + raw * 0.22;
  const short = Math.max(0, 1 - dose / need);
  const out = 0.18 + raw * (0.0035 + 0.3 * short * short);
  const clear = out < 1;
  const disinfected = cl >= 0.5 && mins >= 30 && clear;
  return (
    <Model
      controls={<>
        <Slider label="Cloudiness of river water" unit="NTU" min={5} max={200} step={5} value={raw} onChange={setRaw} />
        <Slider label="Coagulant dose" unit="mg/L" min={0} max={60} value={dose} onChange={setDose} />
        <Slider label="Free chlorine" unit="mg/L" min={0} max={2} step={0.1} value={cl} onChange={setCl} fmt={f1} />
        <Slider label="Contact time" unit="min" min={5} max={60} step={5} value={mins} onChange={setMins} />
      </>}
      tryThis="find the lowest coagulant dose that brings the water below 1 NTU, then fix the disinfection. Now raise the river cloudiness, as a storm would, and see what has to change."
    >
      <Readouts items={[
        { label: 'After filtration', value: f2(out), unit: 'NTU', kind: clear ? 'good' : 'crit' },
        { label: 'Chlorine × time', value: f0(cl * mins), unit: 'mg·min/L', kind: cl >= 0.5 && mins >= 30 ? 'good' : 'crit' },
        { label: 'Result', value: disinfected ? 'Safe to supply' : 'Do not supply', kind: disinfected ? 'good' : 'crit' },
      ]} />
      <ul className="findings">
        <li>{clear ? 'The water is clear enough for chlorine to work.' : 'The water is still cloudy. Particles shield microbes from chlorine.'}</li>
        <li>{cl >= 0.5 && mins >= 30 ? 'Chlorine has had enough strength and time.' : 'Chlorine needs at least 0.5 mg/L for at least 30 minutes.'}</li>
        {clear && dose > need * 1.25 && <li>The dose is well above what this water needs. That wastes chemicals and makes more sludge.</li>}
      </ul>
      <p className="tiny muted" style={{ margin: 0 }}>Simplified model. Real plants find the dose with a jar test on the actual water.</p>
    </Model>
  );
}

// ---------- 3. storage ----------
export function TankModel() {
  const [inflow, setInflow] = useState(3600);
  const [cap, setCap] = useState(20000);
  const [avg, setAvg] = useState(4000);
  const { data, low, high, spilled, emptyAt } = useMemo(() => {
    let v = cap * 0.6;
    let lo = v;
    let hi = v;
    let sp = 0;
    let empty = null;
    const d = [{ x: 0, level: 60 }];
    for (let h = 0; h < 24; h++) {
      v += inflow - avg * DIURNAL[h];
      if (v > cap) { sp += v - cap; v = cap; }
      if (v <= 0) { v = 0; empty ??= h + 1; }
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
      d.push({ x: h + 1, level: (v / cap) * 100 });
    }
    return { data: d, low: (lo / cap) * 100, high: (hi / cap) * 100, spilled: sp, emptyAt: empty };
  }, [inflow, cap, avg]);
  return (
    <Model
      controls={<>
        <Slider label="Steady inflow from pumps" unit="m³/h" min={2000} max={6000} step={100} value={inflow} onChange={setInflow} fmt={f0} />
        <Slider label="Average demand" unit="m³/h" min={2000} max={6000} step={100} value={avg} onChange={setAvg} fmt={f0} />
        <Slider label="Tank capacity" unit="m³" min={5000} max={60000} step={1000} value={cap} onChange={setCap} fmt={f0} />
      </>}
      tryThis="set the inflow equal to the average demand. The level still moves during the day, but where does it finish? Then shrink the tank until it runs dry in the evening."
    >
      <Readouts items={[
        { label: 'Lowest level', value: f0(low), unit: '%', kind: low < 15 ? 'crit' : low < 30 ? 'warn' : 'good' },
        { label: 'Highest level', value: f0(high), unit: '%', kind: spilled > 0 ? 'warn' : 'good' },
        emptyAt != null
          ? { label: 'Tank runs dry at', value: hourFmt(emptyAt), kind: 'crit' }
          : { label: 'Overflow', value: f0(spilled), unit: 'm³', kind: spilled > 0 ? 'warn' : 'good' },
      ]} />
      <XYPlot data={data} xLabel="Time of day" unit="%" xFmt={hourFmt} yDomain={[0, 100]} series={[{ key: 'level', name: 'Tank level', color: 'var(--s1)' }]} />
    </Model>
  );
}

// ---------- 4. pipes ----------
export function PipeModel() {
  const [q, setQ] = useState(1500);
  const [d, setD] = useState(600);
  const [l, setL] = useState(10);
  const [c, setC] = useState(120);
  const h = headloss(q, d, l, c);
  const v = velocity(q, d);
  const data = useMemo(() => Array.from({ length: 41 }, (_, i) => ({ x: i * 100, h: headloss(i * 100, d, l, c) })), [d, l, c]);
  const top = Math.max(50, Math.min(400, h * 1.6));
  return (
    <Model
      controls={<>
        <Slider label="Flow Q" unit="m³/h" min={100} max={4000} step={50} value={q} onChange={setQ} fmt={f0} />
        <Slider label="Diameter D" unit="mm" min={300} max={1200} step={50} value={d} onChange={setD} />
        <Slider label="Length L" unit="km" min={1} max={60} value={l} onChange={setL} />
        <Slider label="Smoothness C (140 new plastic, 90 old iron)" min={80} max={150} step={5} value={c} onChange={setC} />
      </>}
      tryThis="note the head loss, then double the flow. Now halve the diameter instead. Which one hurts more?"
    >
      <Readouts items={[
        { label: 'Head loss', value: f1(h), unit: 'm' },
        { label: 'Per kilometre', value: f2(h / l), unit: 'm/km', kind: h / l > 5 ? 'warn' : 'good' },
        { label: 'Velocity', value: f2(v), unit: 'm/s', kind: v > 2.5 ? 'crit' : v > 2 || v < 0.3 ? 'warn' : 'good' },
      ]} />
      <XYPlot data={data} xLabel="Flow, m³/h" unit="m" digits={1} xFmt={f0} yDomain={[0, Math.ceil(top / 10) * 10]} dot={{ x: q, y: h }} series={[{ key: 'h', name: 'Head loss', color: 'var(--s1)' }]} />
      <p className="tiny muted" style={{ margin: 0 }}>{v > 2.5 ? 'This is too fast: expect noise, wear and damaging pressure surges.' : v < 0.3 ? 'This is very slow: sediment can settle and water can go stale.' : 'The velocity is in a workable range for a water main.'}</p>
    </Model>
  );
}

// ---------- 5. pumps ----------
export function PumpModel() {
  const s = byId['PS-RJ'];
  const pipe = byId[s.pipeline];
  const [n, setN] = useState(3);
  const [speed, setSpeed] = useState(100);
  const [lift, setLift] = useState(79);
  const sp = speed / 100;
  const { Q, H } = operatingPoint({ n, H0: s.H0, a: s.a, speed: sp }, lift, pipe);
  const eta = Q > 0 ? pumpEfficiency(Q / n / sp, s.bepQ, s.etaMax) : 0;
  const kw = Q > 0 ? electricalPowerKw(Q, H, eta) : 0;
  const data = useMemo(() => Array.from({ length: 51 }, (_, i) => {
    const x = i * 220;
    const p = s.H0 * sp * sp - s.a * (x / n) ** 2;
    return { x, pump: p > 0 ? p : null, system: lift + headloss(x, pipe.diameter, pipe.length, pipe.C) };
  }), [n, sp, lift, s, pipe]);
  return (
    <Model
      controls={<>
        <Slider label="Pumps running" min={1} max={4} value={n} onChange={setN} />
        <Slider label="Pump speed" unit="%" min={50} max={100} value={speed} onChange={setSpeed} />
        <Slider label="Static lift" unit="m" min={40} max={140} value={lift} onChange={setLift} />
      </>}
      tryThis="go from 3 pumps to 4. The flow does not rise by a third, because the extra flow meets more friction. Then lower the speed until the pumps deliver nothing."
    >
      <Readouts items={[
        { label: 'Flow', value: f0(Q), unit: 'm³/h', kind: Q > 0 ? '' : 'crit' },
        { label: 'Head', value: f0(H), unit: 'm' },
        { label: 'Pump efficiency', value: f0(eta * 100), unit: '%', kind: eta > 0.75 ? 'good' : eta > 0.6 ? 'warn' : 'crit' },
        { label: 'Energy', value: Q > 0 ? f2(kw / Q) : '–', unit: 'kWh/m³' },
      ]} />
      <XYPlot data={data} xLabel="Flow, m³/h" unit="m" xFmt={f0} yDomain={[0, 240]} dot={Q > 0 ? { x: Q, y: H } : null}
        series={[{ key: 'pump', name: 'What the pumps can give', color: 'var(--s1)' }, { key: 'system', name: 'What the pipeline needs', color: 'var(--s2)' }]} />
    </Model>
  );
}

// ---------- 6. pressure ----------
export function PressureModel() {
  const [res, setRes] = useState(100);
  const [ground, setGround] = useState(40);
  const [q, setQ] = useState(2500);
  const [d, setD] = useState(800);
  const len = 8;
  const loss = headloss(q, d, len, 115);
  const head = res - loss;
  const p = Math.max(0, head - ground);
  const y = (m) => 200 - (Math.max(0, Math.min(150, m)) / 150) * 180;
  const kind = p < 10 ? 'crit' : p > 75 ? 'warn' : 'good';
  return (
    <Model
      controls={<>
        <Slider label="Water level in reservoir" unit="m above sea" min={50} max={140} value={res} onChange={setRes} />
        <Slider label="Ground level at customer" unit="m above sea" min={5} max={110} value={ground} onChange={setGround} />
        <Slider label="Flow in the feeder" unit="m³/h" min={0} max={6000} step={100} value={q} onChange={setQ} fmt={f0} />
        <Slider label="Feeder diameter" unit="mm" min={500} max={1200} step={50} value={d} onChange={setD} />
      </>}
      tryThis="set the flow to zero (night) and then to 4,500 m³/h (morning peak). The reservoir has not moved, so where did the pressure go?"
    >
      <svg viewBox="0 0 520 220" className="hgl" role="img" aria-label={`Pressure at the customer is ${f1(p)} metres`}>
        <path d={`M0 ${y(res - 6)} L70 ${y(res - 6)} Q 200 ${y((res + ground) / 2 - 8)} 440 ${y(ground)} L520 ${y(ground)} V220 H0 Z`} fill="var(--panel-3)" />
        <rect x="14" y={y(res)} width="52" height={y(res - 6) - y(res)} fill="var(--water-2)" />
        <rect x="14" y={y(res + 4)} width="52" height={y(res - 6) - y(res + 4)} fill="none" stroke="var(--text-2)" strokeWidth="1.5" />
        <line x1="66" x2="440" y1={y(res)} y2={y(res)} stroke="var(--muted)" strokeDasharray="4 4" />
        <line x1="66" x2="440" y1={y(res)} y2={y(head)} stroke="var(--water)" strokeWidth="2.5" />
        <line x1="440" x2="440" y1={y(Math.max(head, ground))} y2={y(ground)} stroke={`var(--${kind})`} strokeWidth="4" />
        <path d={`M448 ${y(ground)} v-16 l14 -11 l14 11 v16 z`} fill="var(--panel)" stroke="var(--text-2)" strokeWidth="1.5" />
        <text x="250" y={y(res) - 6} textAnchor="middle">Level with no flow</text>
        <text x="432" y={Math.min(212, (y(Math.max(head, ground)) + y(ground)) / 2 + 4)} textAnchor="end">{f0(p)} m pressure</text>
      </svg>
      <Readouts items={[
        { label: 'Friction loss', value: f1(loss), unit: 'm' },
        { label: 'Pressure', value: f1(p), unit: 'm', kind },
        { label: 'Same as', value: f1(p / 10.2), unit: 'bar', kind },
      ]} />
      <p className="tiny muted" style={{ margin: 0 }}>{p < 10 ? 'Below the 10 m service minimum: upper floors get no water.' : p > 75 ? 'Above 75 m: leaks run faster and pipes burst more often.' : 'A good service pressure.'}</p>
    </Model>
  );
}

// ---------- 7. energy ----------
export function EnergyModel() {
  const [head, setHead] = useState(150);
  const [eta, setEta] = useState(78);
  const [loss, setLoss] = useState(20);
  const perPumped = electricalPowerKw(1000, head, eta / 100) / 1000;
  const process = 0.14;
  const perDelivered = (perPumped + process) / (1 - loss / 100);
  const rate = TARIFF.bands[1].rate;
  return (
    <Model
      controls={<>
        <Slider label="Total pumping head" unit="m" min={20} max={300} step={5} value={head} onChange={setHead} />
        <Slider label="Pump efficiency" unit="%" min={40} max={88} value={eta} onChange={setEta} />
        <Slider label="Water lost before the customer" unit="%" min={0} max={50} value={loss} onChange={setLoss} />
      </>}
      tryThis="find how far you must cut losses from 40 % to save as much energy per m³ as raising pump efficiency from 60 % to 80 %."
    >
      <Readouts items={[
        { label: 'Pumping, per m³ pumped', value: f2(perPumped), unit: 'kWh/m³' },
        { label: 'Total, per m³ delivered', value: f2(perDelivered), unit: 'kWh/m³', kind: perDelivered < 0.7 ? 'good' : perDelivered < 1 ? 'warn' : 'crit' },
        { label: 'Energy cost', value: `TZS ${f0(perDelivered * rate)}`, unit: 'per m³' },
      ]} />
      <div className="energy-bar" aria-hidden="true">
        {[['Pumping', perPumped, 'var(--s7)'], ['Treatment and intake', process, 'var(--s1)'], ['Wasted on lost water', perDelivered - perPumped - process, 'var(--s5)']].map(([k, v, c]) => (
          <div key={k}>
            <span className="small">{k}</span>
            <div className="meter-static"><i style={{ width: `${Math.min(100, (v / 1.6) * 100)}%`, background: c }} /></div>
            <span className="mono small">{f2(v)}</span>
          </div>
        ))}
      </div>
      <p className="tiny muted" style={{ margin: 0 }}>Treatment and intake fixed at 0.14 kWh/m³. Cost uses the twin’s assumed standard tariff of TZS {rate}/kWh.</p>
    </Model>
  );
}

// ---------- 8. leakage ----------
export function LeakageModel() {
  const [p, setP] = useState(45);
  const [n1, setN1] = useState(1);
  const [burst, setBurst] = useState(80);
  const [hours, setHours] = useState(48);
  const base = 200; // m³/h at 45 m
  const leak = base * (p / 45) ** n1;
  const lost = burst * hours;
  const data = useMemo(() => Array.from({ length: 41 }, (_, i) => ({ x: i * 2, leak: base * ((i * 2) / 45) ** n1 })), [n1]);
  return (
    <Model
      controls={<>
        <Slider label="Pressure in the district" unit="m" min={10} max={80} value={p} onChange={setP} />
        <Slider label="Leakage exponent N1" min={0.5} max={1.5} step={0.1} value={n1} onChange={setN1} fmt={f1} />
        <Slider label="Size of a burst" unit="m³/h" min={5} max={300} step={5} value={burst} onChange={setBurst} />
        <Slider label="Hours until it is repaired" unit="h" min={2} max={240} step={2} value={hours} onChange={setHours} />
      </>}
      tryThis="compare a 300 m³/h burst fixed in 6 hours with a 10 m³/h leak nobody notices for 240 hours. Small and hidden can be worse than big and obvious."
    >
      <Readouts items={[
        { label: 'Background leakage', value: f0(leak), unit: 'm³/h' },
        { label: 'Change from 45 m', value: `${leak >= base ? '+' : '−'}${f0(Math.abs(leak / base - 1) * 100)}`, unit: '%', kind: leak <= base ? 'good' : 'warn' },
        { label: 'Burst loses', value: f0(lost), unit: 'm³' },
        { label: 'Enough for', value: f0(lost / 0.1), unit: 'people for a day' },
      ]} />
      <XYPlot data={data} xLabel="Pressure, m" unit="m³/h" dot={{ x: p, y: leak }} yDomain={[0, 500]} series={[{ key: 'leak', name: 'Background leakage', color: 'var(--s5)' }]} />
      <p className="tiny muted" style={{ margin: 0 }}>People served assumes 100 litres per person per day.</p>
    </Model>
  );
}

// ---------- 9. demand ----------
export function DemandModel() {
  const [pop, setPop] = useState(190000);
  const [lpcd, setLpcd] = useState(110);
  const [growth, setGrowth] = useState(4.5);
  const [years, setYears] = useState(0);
  const future = pop * (1 + growth / 100) ** years;
  const avg = (future * lpcd) / 1000 / 24;
  const peak = Math.max(...DIURNAL);
  const data = DIURNAL.map((k, h) => ({ x: h, demand: avg * k, avg }));
  return (
    <Model
      controls={<>
        <Slider label="Population today" min={20000} max={1000000} step={10000} value={pop} onChange={setPop} fmt={f0} />
        <Slider label="Use per person" unit="L/day" min={30} max={250} step={5} value={lpcd} onChange={setLpcd} />
        <Slider label="Population growth" unit="%/yr" min={0} max={8} step={0.5} value={growth} onChange={setGrowth} fmt={f1} />
        <Slider label="Years ahead" min={0} max={25} value={years} onChange={setYears} />
      </>}
      tryThis="keep growth at 4.5 % and move years ahead until demand has doubled. That is how long a new treatment works has to be planned, funded and built."
    >
      <Readouts items={[
        { label: 'Population', value: f0(future) },
        { label: 'Average demand', value: f0(avg), unit: 'm³/h' },
        { label: 'Morning peak', value: f0(avg * peak), unit: 'm³/h', kind: 'warn' },
        { label: 'Per day', value: f0(avg * 24), unit: 'm³' },
      ]} />
      <XYPlot data={data} xLabel="Hour of day" unit="m³/h" xFmt={hourFmt} series={[{ key: 'demand', name: 'Demand', color: 'var(--s2)' }, { key: 'avg', name: 'Average', color: 'var(--s1)', dashed: true }]} />
    </Model>
  );
}

// ---------- 10. detection ----------
export function DetectionModel() {
  const [leak, setLeak] = useState(60);
  const [noiseSd, setNoise] = useState(25);
  const [limit, setLimit] = useState(40);
  const START = 12;
  const r = useMemo(() => {
    const rand = mulberry32(7);
    let smooth = 0;
    let over = 0;
    let found = null;
    let falseAlarm = false;
    const d = [];
    for (let i = 0; i <= 96; i++) {
      const h = i / 4;
      const raw = (h >= START ? leak : 0) + gaussian(rand) * noiseSd;
      smooth += (raw - smooth) * 0.3;
      over = smooth > limit ? over + 1 : 0;
      if (over >= 4) {
        if (h < START) falseAlarm = true;
        else found ??= h;
      }
      d.push({ x: h, raw, smooth });
    }
    return { d, found, falseAlarm };
  }, [leak, noiseSd, limit]);
  return (
    <Model
      controls={<>
        <Slider label="Real leak, starting at 12:00" unit="m³/h" min={0} max={200} step={5} value={leak} onChange={setLeak} />
        <Slider label="Meter noise" unit="m³/h" min={0} max={80} step={5} value={noiseSd} onChange={setNoise} />
        <Slider label="Alarm limit" unit="m³/h" min={5} max={150} step={5} value={limit} onChange={setLimit} />
      </>}
      tryThis="lower the alarm limit to catch a 30 m³/h leak. At what point do you start getting alarms before any leak exists?"
    >
      <Readouts items={[
        { label: 'Leak found', value: leak === 0 ? 'No leak' : r.found == null ? 'Missed' : `${f1(r.found - START)} h later`, kind: leak === 0 ? '' : r.found == null ? 'crit' : 'good' },
        { label: 'Before the leak started', value: r.falseAlarm ? 'False alarm' : 'No false alarm', kind: r.falseAlarm ? 'crit' : 'good' },
      ]} />
      <XYPlot data={r.d} xLabel="Time of day" unit="m³/h" xFmt={hourFmt} yDomain={[-100, 250]}
        refLines={[{ y: limit, label: 'Alarm limit', color: 'var(--crit)' }, { x: START, label: 'Leak starts' }]}
        series={[{ key: 'raw', name: 'Measured minus expected', color: 'var(--s4)', dashed: true }, { key: 'smooth', name: 'Smoothed', color: 'var(--s1)' }]} />
      <p className="tiny muted" style={{ margin: 0 }}>The alarm sounds when the smoothed difference stays above the limit for an hour.</p>
    </Model>
  );
}
