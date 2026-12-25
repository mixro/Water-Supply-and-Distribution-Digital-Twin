import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { FlaskConical, Play, Radio, RotateCcw, Layers, ClipboardList, Lightbulb, Loader2, X, Check, Plus } from 'lucide-react';
import { useSim } from '../sim/SimulationContext.jsx';
import { PRESETS, defaultParams, applyStack } from '../sim/scenarios.js';
import { AnyIcon, Card, PageIntro, Status, IconTile, Tabs } from '../components/ui.jsx';
import { TimeChart } from '../components/charts.jsx';
import TwinView from '../components/network/TwinView.jsx';
import ExercisePanel, { ExerciseGrid } from '../learn/ExercisePanel.jsx';
import { EXERCISES, EXERCISE_START, exerciseById } from '../learn/exercises.js';
import { recordExercise, useProgress } from '../learn/progress.js';
import { fmtDateTime } from '../sim/time.js';
import { f0, f1, f2, f3, compact, tzs } from '../utils/format.js';

const METRICS = [
  { key: 'kwhPerM3', label: 'Energy per m³ delivered', unit: 'kWh/m³', fmt: f3, better: 'lower' },
  { key: 'energy', label: 'Energy used', unit: 'kWh', fmt: f0, better: 'lower' },
  { key: 'cost', label: 'Energy cost (assumed tariff)', unit: '', fmt: tzs, better: 'lower' },
  { key: 'delivered', label: 'Water delivered to customers', unit: 'm³', fmt: f0, better: 'higher' },
  { key: 'unserved', label: 'Unserved demand', unit: 'm³', fmt: f0, better: 'lower' },
  { key: 'lost', label: 'Water lost (leakage + bursts)', unit: 'm³', fmt: f0, better: 'lower' },
  { key: 'nrwPct', label: 'Non-revenue water', unit: '%', fmt: f1, better: 'lower' },
  { key: 'minPressure', label: 'Lowest DMA pressure', unit: 'm', fmt: f1, better: 'higher' },
  { key: 'lowPressureHours', label: 'Hours with a DMA below 10 m', unit: 'h', fmt: f1, better: 'lower' },
  { key: 'minStorage', label: 'Lowest network storage', unit: '%', fmt: f0, better: 'higher' },
  { key: 'peakKw', label: 'Peak electrical load', unit: 'kW', fmt: f0, better: 'lower' },
  { key: 'critical', label: 'Critical alarms raised', unit: '', fmt: f0, better: 'lower' },
];

const GROUP_LABEL = { risk: 'Incidents', demand: 'Demand', improve: 'Improvements', cost: 'Cost' };

function verdict(m, b, s) {
  const diff = s - b;
  const rel = b !== 0 ? diff / Math.abs(b) : diff === 0 ? 0 : 1;
  if (Math.abs(rel) < 0.005 && Math.abs(diff) < 0.05) return ['neutral', 'No change'];
  const good = m.better === 'lower' ? diff < 0 : diff > 0;
  return good ? ['good', 'Better'] : Math.abs(rel) > 0.1 || m.key === 'unserved' || m.key === 'critical' ? ['crit', 'Worse'] : ['warn', 'Worse'];
}

function deltaText(m, b, s) {
  const diff = s - b;
  if (m.key === 'cost') return `${diff >= 0 ? '+' : '−'}${tzs(Math.abs(diff))}`;
  const pct = b !== 0 ? ` (${diff >= 0 ? '+' : '−'}${Math.abs((diff / b) * 100).toFixed(1)} %)` : '';
  return `${diff >= 0 ? '+' : '−'}${m.fmt(Math.abs(diff))}${m.unit ? ` ${m.unit}` : ''}${['nrwPct', 'minStorage', 'minPressure', 'lowPressureHours', 'critical'].includes(m.key) ? '' : pct}`;
}

function findings(r) {
  const b = r.baseline;
  const s = r.scenario;
  const out = [];
  if (s.unserved > 1) out.push(`About ${compact(s.unserved)} m³ of customer demand goes unserved over ${s.hours} h, with a district below 10 m pressure for ${f1(s.lowPressureHours)} h.`);
  else out.push(`All customer demand is met throughout the ${s.hours} h run.`);
  const dk = s.kwhPerM3 - b.kwhPerM3;
  if (Math.abs(dk) > 0.003) out.push(`Energy intensity ${dk < 0 ? 'falls' : 'rises'} from ${f3(b.kwhPerM3)} to ${f3(s.kwhPerM3)} kWh/m³ (${dk < 0 ? '−' : '+'}${Math.abs((dk / b.kwhPerM3) * 100).toFixed(1)} %).`);
  const dc = s.cost - b.cost;
  if (Math.abs(dc) > 1000) out.push(`Energy cost ${dc < 0 ? 'saves' : 'adds'} ${tzs(Math.abs(dc))} over the period (${tzs(Math.abs(dc) * (24 / s.hours) * 365)} a year at this rate).`);
  const dl = s.lost - b.lost;
  if (Math.abs(dl) > 50) out.push(`Water lost ${dl < 0 ? 'drops' : 'increases'} by ${compact(Math.abs(dl))} m³.`);
  if (s.minStorage < b.minStorage - 5) out.push(`Network storage bottoms out at ${f0(s.minStorage)} % against ${f0(b.minStorage)} % in the baseline.`);
  if (s.leaksDetected > 0) out.push(`The leak detectors flagged ${s.leaksDetected} incident${s.leaksDetected > 1 ? 's' : ''} during the run.`);
  return out;
}

/** True while the element is on screen (above the bars at the bottom of a phone). */
function useOnScreen(ref) {
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    if (!ref.current) return undefined;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { rootMargin: '0px 0px -70px 0px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [ref]);
  return seen;
}

function ParamControl({ p, value, onChange }) {
  if (p.type === 'select')
    return (
      <label className="field">
        {p.label}
        <select value={value} onChange={(e) => onChange(e.target.value)}>
          {p.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>
    );
  if (p.type === 'toggle')
    return (
      <label className="row small" style={{ gap: 8 }}>
        <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />
        {p.label}
      </label>
    );
  return (
    <label className="field">
      <span className="row" style={{ justifyContent: 'space-between' }}>
        <span>{p.label}</span>
        <span className="mono" style={{ color: 'var(--text)' }}>{value} {p.unit}</span>
      </span>
      <input type="range" min={p.min} max={p.max} step={p.step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

/**
 * Scenario builder and what-if results. With an `exercise` it runs that exercise instead:
 * fixed start time, only the scenarios the exercise allows, and the exercise panel on top.
 */
function Simulator({ exercise, initial }) {
  const { sim, actions } = useSim();
  const navigate = useNavigate();
  const [stack, setStack] = useState(exercise?.stack ?? initial?.stack ?? [{ id: 'pump-failure', params: defaultParams(PRESETS[0]) }]);
  const [hours, setHours] = useState(exercise?.hours ?? initial?.hours ?? 48);
  const [picks, setPicks] = useState({});
  const [result, setResult] = useState(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);
  const worker = useRef(null);
  const reqId = useRef(0);
  const resultsRef = useRef(null);
  const runRef = useRef(null);
  const runOnScreen = useOnScreen(runRef);

  useEffect(() => {
    worker.current = new Worker(new URL('../sim/whatif.worker.js', import.meta.url), { type: 'module' });
    worker.current.onmessage = (e) => {
      if (e.data.id !== reqId.current) return;
      setRunning(false);
      if (e.data.error) setError(e.data.error);
      else {
        setResult(e.data.result);
        if (exercise && (exercise.type === 'predict' || exercise.goals.every((g) => g.test(e.data.result)))) recordExercise(exercise.id);
        setTimeout(() => (exercise ? document.getElementById('exercise') : resultsRef.current)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
      }
    };
    return () => worker.current?.terminate();
  }, [exercise]);

  const toggle = (preset) => {
    setStack((st) => (st.some((x) => x.id === preset.id) ? st.filter((x) => x.id !== preset.id) : [...st, { id: preset.id, params: defaultParams(preset) }]));
  };
  const setParam = (id, key, v) => setStack((st) => st.map((x) => (x.id === id ? { ...x, params: { ...x.params, [key]: v } } : x)));

  const run = () => {
    if (!stack.length) return;
    setRunning(true);
    setError(null);
    reqId.current += 1;
    worker.current.postMessage({ id: reqId.current, stack, hours, start: exercise ? EXERCISE_START : sim.time, seed: 4242 });
  };

  const applyLive = () => {
    actions.resetScenario();
    actions.applyStack((api) => applyStack(api, stack, api.state.time));
  };

  const liveLabel = sim.scenario.label;
  const chartData = result?.merged ?? [];
  const grouped = useMemo(() => ['risk', 'demand', 'improve', 'cost'].map((k) => ({ k, items: PRESETS.filter((p) => p.kind === k && (!exercise || exercise.allowed?.includes(p.id))) })).filter((g) => g.items.length), [exercise]);
  const showBuilder = exercise?.type !== 'predict';
  const isLocked = (id) => Boolean(exercise?.locked?.includes(id));

  return (
    <>
      {exercise && (
        <ExercisePanel
          ex={exercise} picks={picks} result={result} running={running} error={error} onRun={run}
          onPick={(i, k) => setPicks((p) => ({ ...p, [i]: k }))}
          onExperiment={() => navigate('/simulation', { state: { stack, hours } })}
        />
      )}

      {showBuilder && (
        <Card icon={Layers} id="scenario-stack" title="Set up the simulation" className="console" sub={stack.length ? `${stack.length} scenario${stack.length > 1 ? 's' : ''} selected${stack.length > 1 ? ', combined in order' : ''}` : 'Choose at least one scenario to start'}>
          <div className="console-pick">
            {grouped.map(({ k, items }) => (
              <div key={k} className="console-group" role="group" aria-label={GROUP_LABEL[k]}>
                <span className="console-label">{GROUP_LABEL[k]}</span>
                <div className="chips">
                  {items.map((p) => {
                    const on = stack.some((x) => x.id === p.id);
                    return (
                      <button key={p.id} type="button" className={`scenario-chip ${on ? 'on' : ''}`} onClick={() => toggle(p)} aria-pressed={on} disabled={isLocked(p.id)} title={isLocked(p.id) ? 'Fixed for this exercise' : p.summary}>
                        <AnyIcon icon={p.icon} size={16} /> {p.title} {on ? <Check /> : <Plus />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="console-body" id="scenario-settings">
            <div className="console-settings">
              {stack.length === 0 && <div className="empty">Nothing selected yet. Choose a scenario above to see its settings.</div>}
              {stack.map((s) => {
                const p = PRESETS.find((x) => x.id === s.id);
                return (
                  <div key={s.id} className="stack-item">
                    <div className="row" style={{ justifyContent: 'space-between' }}>
                      <strong className="cell-icon small"><IconTile icon={p.icon} size={24} />{p.title}</strong>
                      {!isLocked(s.id) && <button className="btn icon ghost sm" onClick={() => toggle(p)} aria-label={`Remove ${p.title}`}><X /></button>}
                    </div>
                    <p className="small muted">{p.summary}</p>
                    <fieldset className="plain col" style={{ gap: 10 }} disabled={isLocked(s.id)}>
                      {p.params.map((pp) => (
                        <ParamControl key={pp.key} p={pp} value={s.params[pp.key]} onChange={(v) => setParam(s.id, pp.key, v)} />
                      ))}
                    </fieldset>
                  </div>
                );
              })}
            </div>
            <div className="console-run">
              {!exercise && <div className="row" style={{ justifyContent: 'space-between' }}>
                <span className="small muted">Simulate the next</span>
                <div className="seg" role="group" aria-label="What-if horizon">
                  {[24, 48].map((h) => <button key={h} className={hours === h ? 'on' : ''} onClick={() => setHours(h)}>{h} h</button>)}
                </div>
              </div>}
              <button ref={runRef} className="btn primary run-btn" disabled={!stack.length || running} onClick={run}>
                {running ? <Loader2 className="spin" /> : <Play />} {running ? 'Simulating…' : `Run what-if (${hours} h)`}
              </button>
              <button className="btn" disabled={!stack.length} onClick={applyLive}><Radio /> Apply to live twin</button>
              <button className="btn ghost" onClick={actions.resetScenario}><RotateCcw /> Reset live twin</button>
              {error && <div className="small" style={{ color: 'var(--crit-text)' }}>{error}</div>}
            </div>
          </div>
        </Card>
      )}

      {showBuilder && stack.length > 0 && !runOnScreen && (
        <div className="mobile-actionbar" role="region" aria-label="Scenario actions">
          <span><strong>{stack.length}</strong> selected</span>
          <button className="btn sm" onClick={() => document.getElementById('scenario-settings')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>Adjust</button>
          <button className="btn sm primary" disabled={running} onClick={() => { run(); setTimeout(() => document.getElementById('scenario-settings')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); }}>
            {running ? <Loader2 className="spin" /> : <Play />} Run {hours} h
          </button>
        </div>
      )}

      {running && !result && (
        <div className="skeleton-page"><div className="sk sk-big" /></div>
      )}

      {result && (
        <div ref={resultsRef} className={`col results ${running ? 'stale' : ''}`} style={{ gap: 18 }}>
          <PageIntro title="What-if results" icon={ClipboardList}>
            {result.label} vs baseline · {result.baseline.hours} h from {fmtDateTime(result.baseline.history[0]?.t)} · same starting state and random seed, random bursts and pump trips disabled.
          </PageIntro>

          <div className="grid g-main-side">
            <Card title="Outcome comparison" flush>
              <div className="table-wrap">
                <table className="t compare-table">
                  <thead>
                    <tr><th>Metric</th><th className="num">Baseline</th><th className="num">Scenario</th><th className="num">Change</th><th>Effect</th></tr>
                  </thead>
                  <tbody>
                    {METRICS.map((m) => {
                      const b = result.baseline[m.key];
                      const s = result.scenario[m.key];
                      const [k, label] = verdict(m, b, s);
                      return (
                        <tr key={m.key}>
                          <td>{m.label}</td>
                          <td className="num" data-label="Baseline">{m.fmt(b)}{m.unit && m.key !== 'cost' ? ` ${m.unit}` : ''}</td>
                          <td className="num" data-label="Scenario"><strong>{m.fmt(s)}{m.unit && m.key !== 'cost' ? ` ${m.unit}` : ''}</strong></td>
                          <td className="num" data-label="Change">{deltaText(m, b, s)}</td>
                          <td><Status kind={k}>{label}</Status></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
            <Card icon={Lightbulb} tone="warn" title="Key findings">
              <ul className="findings">
                {findings(result).map((f, i) => <li key={i}>{f}</li>)}
              </ul>
              <button className="btn" style={{ marginTop: 12 }} onClick={applyLive}><Radio /> Apply this scenario to the live twin</button>
            </Card>
          </div>

          <div className="grid g2">
            <Card icon="reservoir" title="Network storage" sub="% of total service storage">
              <TimeChart data={chartData} unit="%" height={230} yDomain={[0, 100]} series={[
                { key: 'bStorage', name: 'Baseline', color: 'var(--s1)', type: 'line', dashed: true },
                { key: 'sStorage', name: 'Scenario', color: 'var(--s2)', type: 'line' },
              ]} />
            </Card>
            <Card icon="sensor" title="Lowest DMA pressure" sub="Worst critical-point pressure across all districts, m">
              <TimeChart data={chartData} unit="m" digits={1} height={230} refLines={[{ y: 10, label: 'Min service 10 m', color: 'rgba(251,179,21,0.7)' }]} series={[
                { key: 'bMinP', name: 'Baseline', color: 'var(--s1)', type: 'line', dashed: true },
                { key: 'sMinP', name: 'Scenario', color: 'var(--s2)', type: 'line' },
              ]} />
            </Card>
            <Card icon="zone" title="Water delivered to customers" sub="m³/h · shaded area is unserved demand in the scenario">
              <TimeChart data={chartData} unit="m³/h" height={230} series={[
                { key: 'bCons', name: 'Baseline', color: 'var(--s1)', type: 'line', dashed: true },
                { key: 'sCons', name: 'Scenario', color: 'var(--s2)', type: 'line' },
                { key: 'sUnserved', name: 'Unserved (scenario)', color: 'var(--s5)', type: 'area' },
              ]} />
            </Card>
            <Card icon="energy" tone="energy" title="Electrical load" sub="Total kW: pumping, treatment and intake">
              <TimeChart data={chartData} unit="kW" height={230} series={[
                { key: 'bKw', name: 'Baseline', color: 'var(--s1)', type: 'line', dashed: true },
                { key: 'sKw', name: 'Scenario', color: 'var(--s7)', type: 'line' },
              ]} />
            </Card>
          </div>
        </div>
      )}

      {!exercise && <Card icon="pipe" title="Live twin" sub={liveLabel ? `Running: ${liveLabel}` : 'Normal operation · apply a scenario to see the network react'}>
        <TwinView sim={sim} layers={{ flow: true, labels: true, pressure: true }} height={460} />
      </Card>}
    </>
  );
}

const TABS = [{ id: 'free', label: 'Free simulation' }, { id: 'exercises', label: 'Guided exercises' }];

export default function SimulationCenter() {
  const { sim, actions } = useSim();
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const { exerciseDone } = useProgress();
  const exercise = exerciseById[params.get('exercise')] ?? null;
  const tab = exercise || params.get('tab') === 'exercises' ? 'exercises' : 'free';
  const liveLabel = sim.scenario.label;
  const done = EXERCISES.filter((e) => exerciseDone(e.id)).length;
  // braces matter: newer browsers return a promise from scrollTo, which React would take for a clean-up function
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [exercise]);

  return (
    <>
      <PageIntro title="Simulation center" icon={FlaskConical}>
        Pick a scenario, adjust it and run it. The simulation compares the result with normal operation, or you can apply it
        to the live twin and watch the network react.
      </PageIntro>

      {liveLabel && (
        <div className="scenario-banner">
          <Radio />
          <span>
            Live twin is running scenario: <strong>{liveLabel}</strong>
          </span>
          <button className="btn sm" onClick={actions.resetScenario}><RotateCcw /> Reset to normal</button>
        </div>
      )}

      <Tabs tabs={TABS} value={tab} onChange={(id) => setParams(id === 'free' ? {} : { tab: id })} />

      {exercise || tab === 'free' ? (
        <Simulator key={exercise?.id ?? 'free'} exercise={exercise} initial={exercise ? null : state} />
      ) : (
        <section className="col" style={{ gap: 14 }}>
          <p className="muted" style={{ margin: 0, maxWidth: 760 }}>
            Commit to a prediction or work towards a goal, then let the simulation answer. Everyone who opens the same
            exercise gets the same numbers, so a class can compare results. {done} of {EXERCISES.length} done.
          </p>
          <ExerciseGrid />
        </section>
      )}
    </>
  );
}
