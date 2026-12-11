// Scenario library and what-if runner.
// Each preset applies a change to a simulation (live or offline) through the engine API.
import { createSimulation } from './engine.js';
import { stations, zones, pipelines, byId } from './network.js';
import { HOUR } from './time.js';

const stationOpts = stations.map((s) => ({ value: s.id, label: s.name }));
const mainOpts = pipelines.filter((p) => p.role === 'Transmission' || p.role === 'Rising main').map((p) => ({ value: p.id, label: p.name }));
const zoneOpts = zones.map((z) => ({ value: z.id, label: `${z.name} DMA` }));

export const PRESETS = [
  {
    id: 'pump-failure',
    title: 'Pumping station failure',
    icon: 'pump',
    kind: 'risk',
    summary: 'A high-lift or booster station trips out completely (motor failure, switchgear fault) until repaired.',
    params: [
      { key: 'station', label: 'Station', type: 'select', options: stationOpts, default: 'PS-RJ' },
      { key: 'hours', label: 'Out of service', type: 'range', min: 2, max: 36, step: 1, default: 12, unit: 'h' },
    ],
    apply: (api, p, t0) => api.setOutage(p.station, t0 + p.hours * HOUR),
  },
  {
    id: 'power-outage',
    title: 'Grid power outage / load shedding',
    icon: 'energy',
    kind: 'risk',
    summary: 'The grid supply to the river works is lost for several hours; both high-lift stations stop.',
    params: [
      { key: 'hours', label: 'Outage duration', type: 'range', min: 1, max: 24, step: 1, default: 8, unit: 'h' },
      { key: 'boosters', label: 'Include booster stations', type: 'toggle', default: false },
    ],
    apply: (api, p, t0) => {
      const until = t0 + p.hours * HOUR;
      api.setOutage('PS-RC', until);
      api.setOutage('PS-RJ', until);
      if (p.boosters) {
        api.setOutage('PS-KM', until);
        api.setOutage('PS-MT', until);
      }
    },
  },
  {
    id: 'main-burst',
    title: 'Trunk main burst',
    icon: 'leak',
    kind: 'risk',
    summary: 'A large burst on a transmission or rising main; the detector must find it from the flow balance.',
    params: [
      { key: 'main', label: 'Main', type: 'select', options: mainOpts, default: 'PL-01' },
      { key: 'rate', label: 'Burst size', type: 'range', min: 100, max: 2500, step: 50, default: 900, unit: 'm³/h' },
      { key: 'position', label: 'Location along main', type: 'range', min: 5, max: 95, step: 5, default: 40, unit: '%' },
    ],
    apply: (api, p) => api.createLeak({ target: p.main, rate: p.rate, position: p.position / 100, cause: 'Scenario: trunk main burst' }),
  },
  {
    id: 'dma-burst',
    title: 'Distribution burst',
    icon: 'zone',
    kind: 'risk',
    summary: 'A burst inside a district metered area; watch DMA inflow rise above the twin’s expectation.',
    params: [
      { key: 'zone', label: 'DMA', type: 'select', options: zoneOpts, default: 'Z-KIN' },
      { key: 'rate', label: 'Burst size', type: 'range', min: 30, max: 800, step: 10, default: 250, unit: 'm³/h' },
    ],
    apply: (api, p) => api.createLeak({ target: p.zone, rate: p.rate, cause: 'Scenario: distribution burst' }),
  },
  {
    id: 'drought',
    title: 'Drought: low river flow',
    icon: 'plant',
    kind: 'risk',
    summary: 'Low flow in the river limits what both river intakes can abstract; groundwater is unaffected.',
    params: [{ key: 'availability', label: 'River works output', type: 'range', min: 30, max: 100, step: 5, default: 65, unit: '%' }],
    apply: (api, p) => {
      api.setPlantAvailability('WTP-RC', p.availability / 100);
      api.setPlantAvailability('WTP-RJ', p.availability / 100);
      api.setPlantAvailability('WTP-MT', Math.min(1, p.availability / 100 + 0.1));
    },
  },
  {
    id: 'heatwave',
    title: 'Heat wave / demand surge',
    icon: 'sensor',
    kind: 'demand',
    summary: 'Hot, dry weather pushes customer demand up across every district.',
    params: [{ key: 'increase', label: 'Demand increase', type: 'range', min: 5, max: 40, step: 1, default: 15, unit: '%' }],
    apply: (api, p, _t0, ctx) => api.setScenario({ demandFactor: (ctx.demandFactor ?? 1) * (1 + p.increase / 100) }),
  },
  {
    id: 'growth',
    title: 'Population growth (future year)',
    icon: 'zone',
    kind: 'demand',
    summary: 'Run today’s network against demand some years ahead at a given annual growth rate.',
    params: [
      { key: 'years', label: 'Years ahead', type: 'range', min: 1, max: 15, step: 1, default: 5, unit: 'yr' },
      { key: 'rate', label: 'Growth rate', type: 'range', min: 1, max: 7, step: 0.5, default: 4.5, unit: '%/yr' },
    ],
    apply: (api, p, _t0, ctx) => api.setScenario({ demandFactor: (ctx.demandFactor ?? 1) * Math.pow(1 + p.rate / 100, p.years) }),
  },
  {
    id: 'nrw',
    title: 'Leakage reduction programme',
    icon: 'leak',
    kind: 'improve',
    summary: 'Active leakage control and pipe renewal cut background leakage across all DMAs.',
    params: [{ key: 'cut', label: 'Background leakage cut', type: 'range', min: 10, max: 70, step: 5, default: 40, unit: '%' }],
    apply: (api, p) => api.setScenario({ leakFactor: 1 - p.cut / 100 }),
  },
  {
    id: 'prv',
    title: 'Pressure management (PRVs)',
    icon: 'sensor',
    kind: 'improve',
    summary: 'Pressure-reducing valves at DMA inlets cap excess pressure, which cuts pressure-dependent leakage.',
    params: [{ key: 'cap', label: 'Maximum DMA pressure', type: 'range', min: 20, max: 60, step: 1, default: 35, unit: 'm' }],
    apply: (api, p) => api.setScenario({ pressureCap: p.cap }),
  },
  {
    id: 'pump-upgrade',
    title: 'Pump refurbishment / VSD retrofit',
    icon: 'pump',
    kind: 'improve',
    summary: 'New impellers, re-wound motors and drives raise pump efficiency at every station.',
    params: [{ key: 'gain', label: 'Efficiency gain', type: 'range', min: 1, max: 12, step: 1, default: 6, unit: 'pts' }],
    apply: (api, p) => api.setScenario({ etaBoost: p.gain / 100 }),
  },
  {
    id: 'tariff',
    title: 'Electricity tariff change',
    icon: 'energy',
    kind: 'cost',
    summary: 'A tariff increase, optionally with tariff-aware pump scheduling to shift pumping off-peak.',
    params: [
      { key: 'increase', label: 'Tariff increase', type: 'range', min: 0, max: 80, step: 5, default: 25, unit: '%' },
      { key: 'shift', label: 'Tariff-aware scheduling', type: 'toggle', default: true },
    ],
    apply: (api, p) => api.setScenario({ tariffMultiplier: 1 + p.increase / 100, energyMode: p.shift ? 'tariff' : 'level' }),
  },
];

export const KIND_LABEL = {
  risk: ['crit', 'Incident'],
  demand: ['warn', 'Demand'],
  improve: ['good', 'Improvement'],
  cost: ['info', 'Cost'],
};

export function defaultParams(preset) {
  return Object.fromEntries(preset.params.map((p) => [p.key, p.default]));
}

/** Apply a stack of [{ preset, params }] to an engine API at time t0. */
export function applyStack(api, stack, t0) {
  const ctx = { demandFactor: 1 };
  for (const { id, params } of stack) {
    const preset = PRESETS.find((p) => p.id === id);
    if (!preset) continue;
    preset.apply(api, params, t0, ctx);
    if (api.state.scenario.demandFactor) ctx.demandFactor = api.state.scenario.demandFactor;
  }
  api.state.scenario.label = stack.map((s) => PRESETS.find((p) => p.id === s.id)?.title).filter(Boolean).join(' + ');
}

function summarise(api, t0, hours) {
  const st = api.state;
  const h = st.history.filter((x) => x.t > t0);
  const dt = 5 / 60;
  const sum = (k) => h.reduce((a, x) => a + (x[k] ?? 0), 0) * dt;
  const energy = sum('totalKw');
  const delivered = sum('consumption');
  const cost = h.reduce((a, x) => a + x.totalKw * x.tariff, 0) * dt;
  const zoneP = (x) => zones.map((z) => x[`${z.id}:p`]);
  const lowPressureHours = h.filter((x) => zoneP(x).some((p) => p < 10)).length * dt;
  const alarms = st.alarms.filter((a) => a.raised > t0);
  return {
    hours,
    energy,
    delivered,
    unserved: sum('unserved'),
    lost: sum('losses'),
    produced: sum('production'),
    cost,
    kwhPerM3: delivered ? energy / delivered : 0,
    nrwPct: sum('supplied') ? (1 - delivered / sum('supplied')) * 100 : 0,
    minPressure: Math.min(...h.map((x) => x.minPressure)),
    minStorage: Math.min(...h.map((x) => x.storagePct)),
    lowPressureHours,
    peakKw: Math.max(...h.map((x) => x.totalKw)),
    alarms: alarms.length,
    critical: alarms.filter((a) => a.severity === 'critical').length,
    leaksDetected: st.leaks.filter((l) => l.detected && l.detected > t0).length,
    history: h,
  };
}

/**
 * Run the same network twice from the same starting point and random seed: once as-is
 * (baseline) and once with the scenario stack applied. Random bursts are disabled so the
 * only difference between the runs is the scenario.
 */
export function runWhatIf({ stack, hours = 48, start, seed = 4242 }) {
  const run = (withScenario) => {
    const api = createSimulation({ seed, start });
    api.setScenario({ autoLeaks: false, autoFaults: false });
    for (const s of stations) for (const p of api.state.stations[s.id].pumps) p.fault = false;
    const t0 = api.state.time;
    if (withScenario) applyStack(api, stack, t0);
    api.advance(hours * 60);
    return summarise(api, t0, hours);
  };
  const baseline = run(false);
  const scenario = run(true);
  const merged = baseline.history.map((b, i) => {
    const s = scenario.history[i] ?? {};
    return {
      t: b.t,
      bStorage: b.storagePct,
      sStorage: s.storagePct,
      bKwh: b.kwhPerM3,
      sKwh: s.kwhPerM3,
      bMinP: b.minPressure,
      sMinP: s.minPressure,
      bCons: b.consumption,
      sCons: s.consumption,
      sUnserved: s.unserved,
      bLoss: b.losses,
      sLoss: s.losses,
      bKw: b.totalKw,
      sKw: s.totalKw,
    };
  });
  return { baseline, scenario, merged, label: stack.map((s) => PRESETS.find((p) => p.id === s.id)?.title).join(' + '), stack };
}

export const describeTarget = (id) => byId[id]?.name ?? id;
