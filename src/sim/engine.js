// Time-stepped digital twin simulation engine.
//
// Each step (default one simulated minute):
//   1. consumer demand per DMA from the diurnal / weekly / temperature demand model
//   2. DMA inflow and critical-point pressure, with pressure-dependent leakage (FAVAD)
//   3. pump scheduling from reservoir levels (with optional tariff-aware mode)
//   4. pump operating points from pump curves against Hazen–Williams system curves
//   5. reservoir mass balance
//   6. treatment plant production, water quality and energy
//   7. SCADA-style meters with noise, leak detection and alarm management
//   8. energy intensity (kWh/m³) and cost accounting

import { plants, stations, reservoirs, zones, pipelines, byId, reservoirArea, tariffAt } from './network.js';

const tariff0 = (hour) => tariffAt(hour).rate;
import { headloss, velocity, operatingPoint, pumpEfficiency, electricalPowerKw } from './hydraulics.js';
import { mulberry32, gaussian, clamp } from './random.js';
import { hourOf, dayKey, MIN, HOUR, DAY } from './time.js';
import { expectedConsumption, temperature } from './demand.js';

const P_REF = 30; // reference pressure for leakage, m
const N1 = 1.0; // FAVAD exponent for background leakage
const N_BURST = 0.5; // orifice exponent for bursts
const SAMPLE_EVERY_MIN = 5;
const HISTORY_LEN = 576; // 48 h at 5-minute resolution
const MAX_EVENTS = 250;
const TRANSMISSION = ['PL-01', 'PL-02', 'PL-03', 'PL-04', 'PL-05'];

const QUALITY_BASE = {
  'WTP-RC': { raw: 70, ph: 7.3 },
  'WTP-RJ': { raw: 55, ph: 7.4 },
  'WTP-MT': { raw: 30, ph: 7.2 },
  'WTP-KB': { raw: 1.5, ph: 7.6 },
};

let leakSeq = 1;
let alarmSeq = 1;

export function createSimulation({ seed = 20261211, start = Date.now() } = {}) {
  const rand = mulberry32(seed);
  const noise = (sd) => gaussian(rand) * sd;

  const state = {
    time: start,
    stepCount: 0,
    scenario: {
      demandFactor: 1,
      energyMode: 'level', // 'level' | 'tariff'
      autoLeaks: true,
      plantAvailability: Object.fromEntries(plants.map((p) => [p.id, 1])),
      outages: {}, // stationId -> time until which the station has no power / is out of service
      tariffMultiplier: 1,
      leakFactor: 1, // scales background leakage (leakage-reduction programmes)
      pressureCap: null, // DMA inlet PRV setting, m (pressure management)
      etaBoost: 0, // pump efficiency gain from refurbishment / new impellers
      label: null,
    },
    plants: {},
    stations: {},
    reservoirs: {},
    zones: {},
    pipelines: {},
    leaks: [],
    alarms: [],
    events: [],
    totals: {},
    today: null,
    daily: [],
    history: [],
    rolling: { kwhPerM3: 0, nrwPct: 0, hours: 0 },
  };

  // ---------- initial conditions ----------
  for (const r of reservoirs) {
    state.reservoirs[r.id] = { level: r.initialLevel * r.maxLevel, pct: r.initialLevel, inflow: 0, outflow: 0, overflow: false };
  }
  for (const s of stations) {
    state.stations[s.id] = {
      pumps: Array.from({ length: s.pumpCount }, (_, i) => ({
        id: `${s.id}-P${i + 1}`,
        label: `P${i + 1}`,
        running: i < s.dutyPumps,
        fault: false,
        faultUntil: 0,
        mode: 'auto', // 'auto' | 'on' | 'off'
        hours: 9000 + Math.round(rand() * 30000),
        starts: 200 + Math.round(rand() * 900),
        vibration: 2 + rand() * 1.5,
        bearingTemp: 55 + rand() * 8,
      })),
      speed: 1,
      lastChange: -Infinity,
      flow: 0,
      head: 0,
      eta: 0,
      powerKw: 0,
      kwhPerM3: 0,
    };
  }
  for (const p of plants) {
    const q = QUALITY_BASE[p.id];
    state.plants[p.id] = { production: 0, rawTurbidity: q.raw, turbidity: 0.4, chlorine: 1.0, ph: q.ph, alumDose: 0, processKw: 0, intakeKw: 0 };
  }
  for (const z of zones) {
    state.zones[z.id] = { consumption: 0, demand: 0, unserved: 0, requested: 0, leakage: 0, burst: 0, inflow: 0, pressure: 35, meterFlow: 0, meterPressure: 35, expected: 0, residual: 0, residualMin: 0, deficit: false };
  }
  for (const pl of pipelines) {
    state.pipelines[pl.id] = { flow: 0, velocity: 0, headloss: 0, upMeter: 0, downMeter: 0, imbalance: 0, imbalanceMin: 0 };
  }

  // ---------- helpers ----------
  function log(type, message, asset) {
    state.events = [{ time: state.time, type, message, asset }, ...state.events].slice(0, MAX_EVENTS);
  }

  function raise(key, severity, category, asset, message, extra = {}) {
    const existing = state.alarms.find((a) => a.key === key && !a.cleared);
    if (existing) {
      existing.message = message;
      Object.assign(existing, extra);
      return existing;
    }
    const alarm = { id: alarmSeq++, key, severity, category, asset, message, raised: state.time, cleared: null, acknowledged: false, ...extra };
    state.alarms = [alarm, ...state.alarms].slice(0, 300);
    log('alarm', `${severity.toUpperCase()}: ${message}`, asset);
    return alarm;
  }

  function clear(key) {
    const a = state.alarms.find((x) => x.key === key && !x.cleared);
    if (a) {
      a.cleared = state.time;
      log('clear', `Cleared: ${a.message}`, a.asset);
    }
  }

  function activeLeakOn(target) {
    return state.leaks.filter((l) => l.target === target && l.status !== 'repaired');
  }

  // ---------- leak management (also used by UI actions) ----------
  function createLeak({ target, rate, position, cause = 'Simulated burst' }) {
    const isPipe = target.startsWith('PL-');
    const leak = {
      id: `LK-${String(leakSeq++).padStart(3, '0')}`,
      target,
      type: isPipe ? 'transmission' : 'dma',
      rate: rate ?? (isPipe ? 60 + rand() * 220 : 40 + rand() * 160),
      position: position ?? (isPipe ? 0.15 + rand() * 0.7 : null),
      cause,
      started: state.time,
      detected: null,
      dispatched: null,
      repairDue: null,
      repaired: null,
      status: 'undetected', // undetected → detected → repairing → repaired
      lostM3: 0,
      estimate: null,
    };
    state.leaks = [leak, ...state.leaks].slice(0, 80);
    log('leak', `${leak.id} started on ${byId[target].name} (${leak.rate.toFixed(0)} m³/h, not yet detected)`, target);
    return leak;
  }

  function dispatchRepair(leakId) {
    const leak = state.leaks.find((l) => l.id === leakId);
    if (!leak || leak.status === 'repairing' || leak.status === 'repaired') return;
    if (!leak.detected) leak.detected = state.time;
    leak.status = 'repairing';
    leak.dispatched = state.time;
    const hours = leak.type === 'transmission' ? 6 + rand() * 6 : 2 + rand() * 4;
    leak.repairDue = state.time + hours * HOUR;
    log('crew', `Repair crew dispatched to ${leak.id} on ${byId[leak.target].name}, ETA ${hours.toFixed(1)} h`, leak.target);
  }

  // ---------- pump scheduling ----------
  function schedule(s, st, dest, hour) {
    const tank = state.reservoirs[dest.id];
    const pct = tank.pct;
    const available = st.pumps.filter((p) => !p.fault && p.mode !== 'off');
    const forced = st.pumps.filter((p) => !p.fault && p.mode === 'on');
    const autoPumps = available.filter((p) => p.mode === 'auto');
    const runningAuto = autoPumps.filter((p) => p.running).length;

    let stopAt = 0.96;
    let fullAt = 0.5;
    let resumeAt = 0.82;
    if (state.scenario.energyMode === 'tariff') {
      const band = tariffAt(hour).name;
      if (band === 'Peak') {
        stopAt = 0.55;
        fullAt = 0.3;
        resumeAt = 0.45;
      } else if (band === 'Off-peak') {
        stopAt = 0.985;
        fullAt = 0.92;
        resumeAt = 0.95;
      }
    }

    const duty = s.dutyPumps;
    let target = runningAuto + forced.length;
    if (pct >= stopAt) target = 0;
    else if (pct < fullAt) target = duty;
    else if (target === 0 && pct < resumeAt) target = Math.max(1, duty - 1);
    else if (pct > (stopAt + resumeAt) / 2 && target > 1) target = Math.max(1, Math.min(target, duty - 1));
    target = clamp(target, forced.length, forced.length + autoPumps.length);

    const minRun = 15 * MIN;
    const current = st.pumps.filter((p) => p.running).length;
    const desiredAuto = Math.max(0, target - forced.length);
    if (desiredAuto !== runningAuto && state.time - st.lastChange >= minRun) {
      // rotate duty by lowest run hours
      const ordered = [...autoPumps].sort((a, b) => a.hours - b.hours);
      const startSet = new Set(ordered.slice(0, desiredAuto).map((p) => p.id));
      // keep already running pumps where possible
      const keep = autoPumps.filter((p) => p.running).slice(0, desiredAuto);
      const chosen = new Set(keep.map((p) => p.id));
      for (const p of ordered) if (chosen.size < desiredAuto && startSet.has(p.id)) chosen.add(p.id);
      for (const p of ordered) if (chosen.size < desiredAuto) chosen.add(p.id);
      for (const p of autoPumps) {
        const next = chosen.has(p.id);
        if (next && !p.running) p.starts++;
        p.running = next;
      }
      st.lastChange = state.time;
    }
    for (const p of forced) {
      if (!p.running) p.starts++;
      p.running = true;
    }
    for (const p of st.pumps) if (p.fault || p.mode === 'off') p.running = false;
    const now = st.pumps.filter((p) => p.running).length;
    if (now !== current) log('pump', `${s.name}: ${now} of ${s.pumpCount} pumps running (reservoir ${(pct * 100).toFixed(0)} %)`, s.id);

    // VSD trim: slow down when the destination is comfortably full
    if (s.vsd) {
      const want = clamp(1.05 - 0.45 * Math.max(0, pct - 0.55), 0.82, 1);
      st.speed += (want - st.speed) * 0.2;
    } else st.speed = 1;
  }

  // ---------- one simulation step ----------
  function step(dtMin = 1) {
    const dt = dtMin / 60; // hours
    state.time += dtMin * MIN;
    state.stepCount++;
    const t = state.time;
    const hour = hourOf(t);
    const sc = state.scenario;

    // random events
    if (sc.autoLeaks && rand() < 0.035 * dt) {
      const pool = [...TRANSMISSION, ...zones.map((z) => z.id)];
      const target = pool[Math.floor(rand() * pool.length)];
      if (activeLeakOn(target).length === 0) createLeak({ target, cause: rand() < 0.5 ? 'Pipe burst' : 'Joint failure' });
    }
    for (const s of stations) {
      const st = state.stations[s.id];
      for (const p of st.pumps) {
        if (p.running && !p.fault && sc.autoFaults !== false && rand() < 0.0015 * dt) {
          p.fault = true;
          p.running = false;
          p.faultUntil = t + (2 + rand() * 6) * HOUR;
          p.faultReason = rand() < 0.5 ? 'Motor overload trip' : 'High bearing temperature';
          raise(`pumpfault:${p.id}`, 'warning', 'Pump', s.id, `${s.short} ${p.label} tripped (${p.faultReason})`);
        }
        if (p.fault && t >= p.faultUntil) {
          p.fault = false;
          clear(`pumpfault:${p.id}`);
          log('pump', `${s.short} ${p.label} returned to service after maintenance`, s.id);
        }
      }
    }

    // 1–2. DMA demand, leakage and pressure
    const zoneOut = {};
    // supply availability: an empty reservoir can only pass on what is pumped into it
    const avail = {};
    for (const r of reservoirs) {
      const rs = state.reservoirs[r.id];
      if (rs.level < 0.03 * r.maxLevel) {
        const requested = zones.filter((z) => z.reservoir === r.id).reduce((a, z) => a + state.zones[z.id].requested, 0) + stations.filter((x) => x.from === r.id).reduce((a, x) => a + state.stations[x.id].flow, 0);
        avail[r.id] = clamp(rs.inflow / Math.max(1, requested), 0, 1);
      } else avail[r.id] = 1;
    }
    const lf = sc.leakFactor ?? 1;
    for (const z of zones) {
      const zs = state.zones[z.id];
      const r = byId[z.reservoir];
      const rs = state.reservoirs[r.id];
      const pipe = byId[z.pipeline];
      const demand = expectedConsumption(z, t, sc.demandFactor) * (1 + noise(0.015));
      let consumption = demand;
      const bursts = activeLeakOn(z.id);
      const burstBase = bursts.reduce((s, l) => s + l.rate, 0);
      const headAvail = r.elevation + rs.level - z.elevation;
      let P = zs.pressure;
      let leakage = 0;
      let burst = 0;
      for (let i = 0; i < 4; i++) {
        const pr = Math.max(P, 0) / P_REF;
        leakage = z.baseDemand * z.backgroundLeak * lf * Math.pow(pr, N1);
        burst = burstBase * Math.pow(pr, N_BURST);
        const Q = consumption + leakage + burst;
        P = Math.max(0, headAvail - headloss(Q, pipe.diameter, pipe.length, pipe.C) - burst * 0.004);
        if (sc.pressureCap != null) P = Math.min(P, sc.pressureCap);
      }
      zs.requested = consumption + leakage + burst;
      let deficit = false;
      const f = avail[r.id];
      if (f < 1) {
        deficit = true;
        consumption *= f;
        leakage *= f;
        burst *= f;
        P = Math.min(P, 1 + 6 * f);
      }
      const inflow = consumption + leakage + burst;
      zs.demand = demand;
      zs.unserved = demand - consumption;
      zs.consumption = consumption;
      zs.leakage = leakage;
      zs.burst = burst;
      zs.inflow = inflow;
      zs.pressure = P;
      zs.deficit = deficit;
      zs.meterFlow = inflow * (1 + noise(0.004));
      zs.meterPressure = P + noise(0.25);
      zoneOut[r.id] = (zoneOut[r.id] ?? 0) + inflow;
      for (const l of bursts) l.lostM3 += l.rate * dt;
      const ps = state.pipelines[pipe.id];
      ps.flow = inflow;
      ps.velocity = velocity(inflow, pipe.diameter);
      ps.headloss = headloss(inflow, pipe.diameter, pipe.length, pipe.C);
      ps.upMeter = zs.meterFlow;
      ps.downMeter = zs.meterFlow;
    }

    // 3–4. pumping stations
    const stationFlow = {};
    for (const s of stations) {
      const st = state.stations[s.id];
      const dest = byId[s.to];
      schedule(s, st, dest, hour);
      const outUntil = sc.outages?.[s.id];
      const out = outUntil != null && t < outUntil;
      if (out) {
        for (const p of st.pumps) p.running = false;
        raise(`outage:${s.id}`, 'critical', 'Power', s.id, `${s.short} out of service (power outage / station failure)`);
      } else if (outUntil != null) {
        clear(`outage:${s.id}`);
        delete sc.outages[s.id];
        log('pump', `${s.short} back in service`, s.id);
      }
      st.outage = out;
      const n = st.pumps.filter((p) => p.running).length;
      const pipe = byId[s.pipeline];
      const destLevel = state.reservoirs[dest.id].level;
      let suction = s.elevation;
      if (s.from.startsWith('R-')) suction = byId[s.from].elevation + state.reservoirs[s.from].level;
      const Hs = dest.elevation + destLevel - suction + (s.boreholeLift ?? 0);
      let { Q, H } = operatingPoint({ n, H0: s.H0, a: s.a, speed: st.speed }, Hs, pipe);
      // plant capacity cap (throttled delivery valve)
      if (s.plant) {
        const cap = (byId[s.plant].capacityM3d / 24) * sc.plantAvailability[s.plant];
        if (Q > cap) {
          Q = cap;
          H = s.H0 * st.speed * st.speed - s.a * Math.pow(Q / Math.max(n, 1), 2);
        }
      }
      // suction reservoir protection for boosters
      if (s.from.startsWith('R-') && state.reservoirs[s.from].pct < 0.08) Q = 0;
      if (n === 0) Q = 0;
      const qPer = n ? Q / n : 0;
      const eta = n && Q > 0 ? Math.min(0.92, pumpEfficiency(qPer / st.speed, s.bepQ, s.etaMax) + (sc.etaBoost ?? 0)) : 0;
      const powerKw = Q > 0 ? electricalPowerKw(Q, H, eta) : 0;
      st.flow = Q;
      st.head = H;
      st.eta = eta;
      st.powerKw = powerKw;
      st.kwhPerM3 = Q > 0 ? powerKw / Q : 0;
      st.running = n;
      st.suctionP = s.from.startsWith('R-') ? state.reservoirs[s.from].level : 3;
      st.dischargeP = H - (s.boreholeLift ?? 0);
      for (const p of st.pumps) {
        if (p.running) {
          p.hours += dt;
          p.vibration += (2.2 + (1 - eta / s.etaMax) * 6 - p.vibration) * 0.05 + noise(0.02);
          p.bearingTemp += (58 + (powerKw / Math.max(n, 1) / s.motorKw) * 18 - p.bearingTemp) * 0.03 + noise(0.05);
        } else {
          p.vibration += (0 - p.vibration) * 0.1;
          p.bearingTemp += (32 - p.bearingTemp) * 0.02;
        }
      }
      stationFlow[s.id] = Q;

      // transmission main with possible leaks
      const ps = state.pipelines[pipe.id];
      const leaks = activeLeakOn(pipe.id);
      const pressureRatio = Q > 0 ? 1 : 0.35; // static pressure still drives a small leak when pumps stop
      const leakQ = leaks.reduce((acc, l) => acc + l.rate * pressureRatio, 0);
      for (const l of leaks) l.lostM3 += l.rate * pressureRatio * dt;
      ps.flow = Q;
      ps.leak = Math.min(leakQ, Q + leakQ);
      ps.delivered = Math.max(0, Q - leakQ);
      ps.velocity = velocity(Q, pipe.diameter);
      ps.headloss = headloss(Q, pipe.diameter, pipe.length, pipe.C);
      ps.upMeter = Q * (1 + noise(0.003));
      ps.downMeter = ps.delivered * (1 + noise(0.003));
    }
    // booster suction pipe
    const suct = state.pipelines['PL-12'];
    suct.flow = stationFlow['PS-KM'];
    suct.velocity = velocity(suct.flow, 800);
    suct.headloss = headloss(suct.flow, 800, 0.6, 120);
    suct.upMeter = suct.flow;
    suct.downMeter = suct.flow;

    // 5. reservoir mass balance
    for (const r of reservoirs) {
      const rs = state.reservoirs[r.id];
      const inflow = stations.filter((s) => s.to === r.id).reduce((acc, s) => acc + state.pipelines[s.pipeline].delivered, 0);
      const outflow = (zoneOut[r.id] ?? 0) + stations.filter((s) => s.from === r.id).reduce((acc, s) => acc + stationFlow[s.id], 0);
      const area = reservoirArea(r);
      const prev = rs.level;
      rs.level = clamp(rs.level + ((inflow - outflow) * dt) / area, 0, r.maxLevel);
      rs.overflow = rs.level >= r.maxLevel * 0.999 && inflow > outflow;
      rs.pct = rs.level / r.maxLevel;
      rs.volume = rs.level * area;
      rs.inflow = inflow;
      rs.outflow = outflow;
      rs.trend = (rs.level - prev) / dt; // m/h
      rs.hoursToEmpty = outflow > inflow ? rs.volume / (outflow - inflow) : null;
    }

    // 6. treatment plants
    for (const p of plants) {
      const ps = state.plants[p.id];
      const q = QUALITY_BASE[p.id];
      const production = stationFlow[p.station];
      ps.production = production;
      ps.rawTurbidity = Math.max(0.5, ps.rawTurbidity + (q.raw - ps.rawTurbidity) * 0.01 * dtMin + noise(q.raw * 0.01));
      ps.turbidity = clamp(0.18 + ps.rawTurbidity * 0.0035 + noise(0.02), 0.05, 5);
      ps.chlorine = clamp(ps.chlorine + (1.0 - ps.chlorine) * 0.05 + noise(0.015), 0.2, 2);
      ps.ph = clamp(ps.ph + (q.ph - ps.ph) * 0.05 + noise(0.01), 6.5, 8.5);
      ps.alumDose = p.id === 'WTP-KB' ? 0 : 8 + ps.rawTurbidity * 0.22;
      ps.processKw = production * p.processKwhPerM3;
      ps.intakeKw = production * p.intakeKwhPerM3;
      ps.utilisation = production / (p.capacityM3d / 24);
    }

    // 7. leak detection
    for (const id of TRANSMISSION) {
      const ps = state.pipelines[id];
      const pipe = byId[id];
      const imb = ps.upMeter - ps.downMeter;
      ps.imbalance += (imb - ps.imbalance) * Math.min(1, 0.12 * dtMin);
      const threshold = Math.max(0.02 * ps.flow, 25);
      if (ps.flow > 0 && ps.imbalance > threshold) ps.imbalanceMin += dtMin;
      else ps.imbalanceMin = Math.max(0, ps.imbalanceMin - dtMin);
      if (ps.imbalanceMin >= 12) {
        for (const l of activeLeakOn(id)) {
          if (l.status === 'undetected') {
            l.status = 'detected';
            l.detected = t;
            l.method = 'Flow balance (inlet vs outlet meters) + transient pressure';
            l.estimate = { rate: ps.imbalance, chainage: clamp(l.position + noise(0.04), 0.02, 0.98) * pipe.length, confidence: 0.82 + rand() * 0.12 };
            raise(`leak:${l.id}`, 'critical', 'Leakage', id, `Leak suspected on ${pipe.name}: ~${ps.imbalance.toFixed(0)} m³/h near km ${l.estimate.chainage.toFixed(1)}`, { leakId: l.id });
          }
        }
      }
    }
    for (const z of zones) {
      const zs = state.zones[z.id];
      const pipe = byId[z.pipeline];
      const r = byId[z.reservoir];
      // twin expectation: modelled consumption + background leakage at modelled pressure
      const exp = expectedConsumption(z, t, sc.demandFactor);
      let P = zs.pressure;
      let expectedQ = exp;
      for (let i = 0; i < 3; i++) {
        expectedQ = exp * avail[r.id] + z.baseDemand * z.backgroundLeak * lf * avail[r.id] * Math.pow(Math.max(P, 0) / P_REF, N1);
        P = Math.max(0, r.elevation + state.reservoirs[r.id].level - z.elevation - headloss(expectedQ, pipe.diameter, pipe.length, pipe.C));
        if (sc.pressureCap != null) P = Math.min(P, sc.pressureCap);
      }
      zs.expected = expectedQ;
      zs.expectedPressure = P;
      const res = zs.meterFlow - expectedQ;
      zs.residual += (res - zs.residual) * Math.min(1, 0.08 * dtMin);
      const threshold = Math.max(0.03 * expectedQ, 30);
      if (zs.residual > threshold) zs.residualMin += dtMin;
      else zs.residualMin = Math.max(0, zs.residualMin - dtMin);
      if (zs.residualMin >= 20) {
        for (const l of activeLeakOn(z.id)) {
          if (l.status === 'undetected') {
            l.status = 'detected';
            l.detected = t;
            l.method = hour >= 0 && hour < 5 ? 'Minimum night flow (MNF) analysis + pressure deficit' : 'DMA inflow vs twin expectation (CUSUM) + pressure deficit';
            l.estimate = { rate: zs.residual, pressureDrop: Math.max(0, P - zs.pressure), confidence: 0.7 + rand() * 0.2 };
            raise(`leak:${l.id}`, 'critical', 'Leakage', z.id, `Burst suspected in ${z.name} DMA: inflow ${zs.residual.toFixed(0)} m³/h above expected`, { leakId: l.id });
          }
        }
      }
      // pressure alarms
      if (zs.pressure < 10) raise(`lowp:${z.id}`, zs.pressure < 4 ? 'critical' : 'warning', 'Pressure', z.id, `Low pressure in ${z.name}: ${zs.pressure.toFixed(1)} m`);
      else if (zs.pressure > 12) clear(`lowp:${z.id}`);
      if (zs.pressure > 75) raise(`highp:${z.id}`, 'warning', 'Pressure', z.id, `High pressure in ${z.name}: ${zs.pressure.toFixed(1)} m (burst risk)`);
      else if (zs.pressure < 72) clear(`highp:${z.id}`);
    }

    // repairs
    for (const l of state.leaks) {
      if (l.status === 'repairing' && t >= l.repairDue) {
        l.status = 'repaired';
        l.repaired = t;
        clear(`leak:${l.id}`);
        log('repair', `${l.id} repaired on ${byId[l.target].name}; ${Math.round(l.lostM3).toLocaleString()} m³ lost`, l.target);
      }
    }

    // reservoir alarms
    for (const r of reservoirs) {
      const rs = state.reservoirs[r.id];
      if (rs.pct < 0.15) raise(`lowlvl:${r.id}`, rs.pct < 0.07 ? 'critical' : 'warning', 'Storage', r.id, `${r.name} low level: ${(rs.pct * 100).toFixed(0)} %`);
      else if (rs.pct > 0.2) clear(`lowlvl:${r.id}`);
      if (rs.overflow) raise(`ovf:${r.id}`, 'warning', 'Storage', r.id, `${r.name} at overflow level`);
      else if (rs.pct < 0.97) clear(`ovf:${r.id}`);
    }

    // station efficiency alarms
    for (const s of stations) {
      const st = state.stations[s.id];
      if (st.flow > 0 && st.eta < s.etaMax * 0.8) raise(`eff:${s.id}`, 'info', 'Energy', s.id, `${s.short} running off BEP: efficiency ${(st.eta * 100).toFixed(0)} %`);
      else clear(`eff:${s.id}`);
    }

    // 8. totals, energy intensity and cost
    let pumpKw = 0;
    let processKw = 0;
    let intakeKw = 0;
    for (const s of stations) pumpKw += state.stations[s.id].powerKw;
    for (const p of plants) {
      processKw += state.plants[p.id].processKw;
      intakeKw += state.plants[p.id].intakeKw;
    }
    const production = plants.reduce((a, p) => a + state.plants[p.id].production, 0);
    const consumption = zones.reduce((a, z) => a + state.zones[z.id].consumption, 0);
    const supplied = zones.reduce((a, z) => a + state.zones[z.id].inflow, 0);
    const unserved = zones.reduce((a, z) => a + state.zones[z.id].unserved, 0);
    const minPressure = Math.min(...zones.map((z) => state.zones[z.id].pressure));
    const rate = tariff0(hour) * (sc.tariffMultiplier ?? 1);
    const losses = zones.reduce((a, z) => a + state.zones[z.id].leakage + state.zones[z.id].burst, 0) + TRANSMISSION.reduce((a, id) => a + (state.pipelines[id].leak ?? 0), 0);
    const totalKw = pumpKw + processKw + intakeKw;
    const tariff = { ...tariffAt(hour), rate };
    state.totals = {
      unserved,
      minPressure,
      production,
      consumption,
      supplied,
      losses,
      nrwPct: supplied > 0 ? (1 - consumption / supplied) * 100 : 0,
      pumpKw,
      processKw,
      intakeKw,
      totalKw,
      kwhPerM3: consumption > 0 ? totalKw / consumption : 0,
      kwhPerM3Produced: production > 0 ? totalKw / production : 0,
      tariff,
      costPerHour: totalKw * tariff.rate,
      storage: reservoirs.reduce((a, r) => a + state.reservoirs[r.id].volume, 0),
      storageCap: reservoirs.reduce((a, r) => a + r.capacity, 0),
      temperature: temperature(t),
      activeLeaks: state.leaks.filter((l) => l.status !== 'repaired').length,
      activeAlarms: state.alarms.filter((a) => !a.cleared).length,
    };

    const key = dayKey(t);
    if (!state.today || state.today.day !== key) {
      if (state.today) state.daily = [...state.daily, state.today].slice(-14);
      state.today = { day: key, energyKwh: 0, pumpKwh: 0, delivered: 0, produced: 0, lost: 0, cost: 0, peakKwh: 0, unserved: 0 };
    }
    const td = state.today;
    td.energyKwh += totalKw * dt;
    td.pumpKwh += pumpKw * dt;
    td.delivered += consumption * dt;
    td.produced += production * dt;
    td.lost += losses * dt;
    td.unserved += unserved * dt;
    td.cost += totalKw * tariff.rate * dt;
    if (tariff.name === 'Peak') td.peakKwh += totalKw * dt;
    td.kwhPerM3 = td.delivered > 0 ? td.energyKwh / td.delivered : 0;

    // history sampling
    if (Math.round(t / MIN) % SAMPLE_EVERY_MIN === 0) {
      const sample = {
        t,
        production,
        consumption,
        supplied,
        losses,
        totalKw,
        pumpKw,
        kwhPerM3: state.totals.kwhPerM3,
        nrwPct: state.totals.nrwPct,
        tariff: tariff.rate,
        unserved,
        minPressure,
        storagePct: (state.totals.storage / state.totals.storageCap) * 100,
      };
      for (const z of zones) {
        sample[`${z.id}:q`] = state.zones[z.id].meterFlow;
        sample[`${z.id}:c`] = state.zones[z.id].consumption;
        sample[`${z.id}:r`] = state.zones[z.id].residual;
        sample[`${z.id}:p`] = state.zones[z.id].meterPressure;
        sample[`${z.id}:e`] = state.zones[z.id].expected;
        sample[`${z.id}:ep`] = state.zones[z.id].expectedPressure;
      }
      for (const r of reservoirs) sample[`${r.id}:pct`] = state.reservoirs[r.id].pct * 100;
      for (const s of stations) {
        sample[`${s.id}:q`] = state.stations[s.id].flow;
        sample[`${s.id}:kw`] = state.stations[s.id].powerKw;
        sample[`${s.id}:sec`] = state.stations[s.id].flow > 0 ? state.stations[s.id].kwhPerM3 : null;
      }
      for (const id of TRANSMISSION) sample[`${id}:imb`] = state.pipelines[id].imbalance;
      for (const p of plants) {
        sample[`${p.id}:q`] = state.plants[p.id].production;
        sample[`${p.id}:raw`] = state.plants[p.id].rawTurbidity;
        sample[`${p.id}:turb`] = state.plants[p.id].turbidity;
        sample[`${p.id}:cl`] = state.plants[p.id].chlorine;
      }
      for (const r of reservoirs) {
        sample[`${r.id}:in`] = state.reservoirs[r.id].inflow;
        sample[`${r.id}:out`] = state.reservoirs[r.id].outflow;
      }
      state.history = state.history.length >= HISTORY_LEN ? [...state.history.slice(1), sample] : [...state.history, sample];
      const last = state.history.slice(-288);
      const kw = last.reduce((a, x) => a + x.totalKw, 0);
      const cons = last.reduce((a, x) => a + x.consumption, 0);
      const sup = last.reduce((a, x) => a + x.supplied, 0);
      state.rolling = { kwhPerM3: cons ? kw / cons : 0, nrwPct: sup ? (1 - cons / sup) * 100 : 0, hours: (last.length * SAMPLE_EVERY_MIN) / 60 };
    }
    state.totals.rolling = state.rolling;
  }

  // ---------- public API ----------
  const api = {
    state,
    step,
    advance(minutes) {
      for (let i = 0; i < minutes; i++) step(1);
    },
    createLeak,
    dispatchRepair,
    setPumpMode(stationId, pumpId, mode) {
      const p = state.stations[stationId].pumps.find((x) => x.id === pumpId);
      if (!p) return;
      p.mode = mode;
      log('operator', `Operator set ${byId[stationId].short} ${p.label} to ${mode.toUpperCase()}`, stationId);
    },
    setScenario(patch) {
      Object.assign(state.scenario, patch);
      log('operator', `Scenario updated: ${Object.entries(patch).map(([k, v]) => `${k}=${typeof v === 'object' ? JSON.stringify(v) : v}`).join(', ')}`);
    },
    setPlantAvailability(plantId, value) {
      state.scenario.plantAvailability = { ...state.scenario.plantAvailability, [plantId]: value };
      log('operator', `${byId[plantId].name} availability set to ${(value * 100).toFixed(0)} %`, plantId);
    },
    setOutage(stationId, untilTime) {
      state.scenario.outages = { ...state.scenario.outages, [stationId]: untilTime };
      log('operator', `${byId[stationId].name} taken out of service until ${new Date(untilTime).toISOString().slice(11, 16)} UTC`, stationId);
    },
    resetScenario() {
      const sc = state.scenario;
      sc.demandFactor = 1;
      sc.energyMode = 'level';
      sc.plantAvailability = Object.fromEntries(plants.map((p) => [p.id, 1]));
      sc.outages = {};
      sc.tariffMultiplier = 1;
      sc.leakFactor = 1;
      sc.pressureCap = null;
      sc.etaBoost = 0;
      sc.label = null;
      for (const s of stations) for (const p of state.stations[s.id].pumps) p.mode = 'auto';
      for (const a of state.alarms) if (a.key.startsWith('outage:') && !a.cleared) clear(a.key);
      log('operator', 'Scenario reset: network returned to normal operating conditions');
    },
    acknowledge(alarmId) {
      const a = state.alarms.find((x) => x.id === alarmId);
      if (a) a.acknowledged = true;
    },
    acknowledgeAll() {
      for (const a of state.alarms) a.acknowledged = true;
    },
  };

  // warm up: simulate the previous 24 h so trends and storage are populated
  state.time = start - DAY;
  const autoLeaks = state.scenario.autoLeaks;
  state.scenario.autoLeaks = false;
  api.advance(24 * 60);
  state.scenario.autoLeaks = autoLeaks;
  state.events = [];
  state.alarms = state.alarms.filter((a) => !a.cleared);
  log('system', 'Digital twin initialised: 24 h warm-up complete, live simulation started');
  return api;
}
