// Demand forecasting: Holt-Winters (triple exponential smoothing, multiplicative weekly season)
// trained on hourly DMA inflow history, plus a long-range planning projection.
import { zones, plants } from './network.js';
import { expectedConsumption } from './demand.js';
import { mulberry32, gaussian } from './random.js';
import { HOUR, DAY } from './time.js';

const SEASON = 168; // hours in a week

/**
 * Synthetic hourly SCADA archive for the last `days` days, ending at `end`.
 * Built from the same demand model as the live twin plus measurement noise, background leakage,
 * slow weather drift and the occasional unusual day (holidays, supply interruptions).
 */
export function buildArchive(end, days = 42, seed = 7) {
  const rand = mulberry32(seed);
  const start = Math.floor((end - days * DAY) / HOUR) * HOUR;
  const n = days * 24;
  const series = {};
  for (const z of zones) series[z.id] = new Array(n);
  const unusual = new Map();
  for (let d = 0; d < days; d++) if (rand() < 0.06) unusual.set(d, rand() < 0.5 ? 0.85 : 1.12);
  let drift = 0;
  const t = new Array(n);
  for (let i = 0; i < n; i++) {
    const ts = start + i * HOUR;
    t[i] = ts;
    drift = drift * 0.97 + gaussian(rand) * 0.006;
    const dayMul = unusual.get(Math.floor(i / 24)) ?? 1;
    for (const z of zones) {
      const c = expectedConsumption(z, ts) * dayMul * (1 + drift);
      const leak = z.baseDemand * z.backgroundLeak * (0.95 + 0.1 * rand());
      series[z.id][i] = (c + leak) * (1 + gaussian(rand) * 0.025);
    }
  }
  return { t, series, start };
}

/** Fit multiplicative Holt-Winters and return the fitted state. */
function fitHW(y, alpha, beta, gamma, m = SEASON) {
  const seasons = Math.floor(y.length / m);
  const avg = (k) => {
    let s = 0;
    for (let i = 0; i < m; i++) s += y[k * m + i];
    return s / m;
  };
  const seasonAvgs = Array.from({ length: seasons }, (_, k) => avg(k));
  const S = new Array(m).fill(0);
  for (let i = 0; i < m; i++) {
    let s = 0;
    for (let k = 0; k < seasons; k++) s += y[k * m + i] / seasonAvgs[k];
    S[i] = s / seasons;
  }
  let L = seasonAvgs[0];
  let T = seasons > 1 ? (seasonAvgs[seasons - 1] - seasonAvgs[0]) / ((seasons - 1) * m) : 0;
  const fitted = new Array(y.length);
  let sse = 0;
  for (let i = 0; i < y.length; i++) {
    const s = S[i % m];
    const yhat = (L + T) * s;
    fitted[i] = yhat;
    if (i >= m) sse += (y[i] - yhat) ** 2;
    const Lp = L;
    L = alpha * (y[i] / s) + (1 - alpha) * (L + T);
    T = beta * (L - Lp) + (1 - beta) * T;
    S[i % m] = gamma * (y[i] / L) + (1 - gamma) * s;
  }
  const resid = y.slice(m).map((v, i) => v - fitted[i + m]);
  const sd = Math.sqrt(resid.reduce((a, r) => a + r * r, 0) / Math.max(1, resid.length));
  return { L, T, S, m, n: y.length, sse, sd, fitted };
}

function forecastHW(model, h) {
  const out = [];
  for (let k = 1; k <= h; k++) out.push((model.L + k * model.T) * model.S[(model.n + k - 1) % model.m]);
  return out;
}

/** Small grid search over smoothing parameters, minimising in-sample one-step SSE. */
function bestHW(y) {
  let best = null;
  for (const alpha of [0.05, 0.12, 0.25]) {
    for (const beta of [0.0, 0.01]) {
      for (const gamma of [0.1, 0.25, 0.4]) {
        const m = fitHW(y, alpha, beta, gamma);
        if (!best || m.sse < best.sse) best = { ...m, params: { alpha, beta, gamma } };
      }
    }
  }
  return best;
}

const mape = (a, f) => (a.reduce((s, v, i) => s + Math.abs((v - f[i]) / v), 0) / a.length) * 100;

/**
 * Forecast the next `horizon` hours for one zone or the whole system ('ALL').
 * Returns history, a back-test on the last week (trained on the earlier weeks) and the forecast
 * with an approximate 90 % prediction interval.
 */
export function forecastZone(archive, zoneId, { horizon = 168, adjust = 1 } = {}) {
  const y = zoneId === 'ALL' ? archive.t.map((_, i) => zones.reduce((s, z) => s + archive.series[z.id][i], 0)) : archive.series[zoneId];
  // back-test
  const train = y.slice(0, y.length - SEASON);
  const test = y.slice(y.length - SEASON);
  const bt = bestHW(train);
  const btF = forecastHW(bt, SEASON);
  const backtestMape = mape(test, btF);
  // naive seasonal benchmark: same hour last week
  const naive = train.slice(train.length - SEASON);
  const naiveMape = mape(test, naive);
  // final model
  const model = bestHW(y);
  const f = forecastHW(model, horizon).map((v) => v * adjust);
  const lastT = archive.t[archive.t.length - 1];
  const fc = f.map((v, k) => {
    const band = 1.645 * model.sd * Math.sqrt(1 + k / 24) * adjust;
    return { t: lastT + (k + 1) * HOUR, forecast: v, band: [Math.max(0, v - band), v + band] };
  });
  const hist = y.map((v, i) => ({ t: archive.t[i], actual: v }));
  const backtest = test.map((v, i) => ({ t: archive.t[y.length - SEASON + i], actual: v, backtest: btF[i] }));
  const daily = [];
  for (let d = 0; d < horizon / 24; d++) {
    const slice = f.slice(d * 24, d * 24 + 24);
    daily.push({ t: fc[d * 24].t, total: slice.reduce((a, b) => a + b, 0), peak: Math.max(...slice) });
  }
  return { hist, backtest, fc, daily, model, backtestMape, naiveMape };
}

/**
 * Long-range planning projection: average-day demand vs installed production capacity.
 * demand_y = base · (1+g)^y · (per-capita factor) / (1 − NRW_y), NRW falling linearly to a target.
 */
export function planningProjection({ baseYear, years = 15, growth = 0.045, nrwNow = 0.3, nrwTarget = 0.2, perCapitaGrowth = 0.005, additions = [] }) {
  const consumption = zones.reduce((a, z) => a + z.baseDemand, 0) * 24; // m³/day
  let capacity = plants.reduce((a, p) => a + p.capacityM3d, 0);
  const rows = [];
  for (let y = 0; y <= years; y++) {
    for (const add of additions) if (add.year === baseYear + y) capacity += add.m3d;
    const nrw = nrwNow + ((nrwTarget - nrwNow) * Math.min(y, 10)) / 10;
    const cons = consumption * Math.pow(1 + growth, y) * Math.pow(1 + perCapitaGrowth, y);
    const required = cons / (1 - nrw);
    rows.push({ year: baseYear + y, consumption: cons, required, capacity, peakDay: required * 1.15 });
  }
  return rows;
}
