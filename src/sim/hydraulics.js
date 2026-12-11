// Hydraulic helper functions used by the simulation engine.
// Units: flow in m³/h, diameter in mm, length in km, head in metres of water column.

export const RHO = 1000; // kg/m³
export const G = 9.81; // m/s²

/**
 * Hazen–Williams friction head loss.
 * hf = 10.67 · L · Q^1.852 / (C^1.852 · D^4.87)   (SI: Q m³/s, D m, L m)
 */
export function headloss(qM3h, diameterMm, lengthKm, C = 120) {
  const q = Math.abs(qM3h) / 3600;
  if (q === 0) return 0;
  const d = diameterMm / 1000;
  const l = lengthKm * 1000;
  return (10.67 * l * Math.pow(q, 1.852)) / (Math.pow(C, 1.852) * Math.pow(d, 4.87));
}

/** Mean velocity in a full circular pipe, m/s. */
export function velocity(qM3h, diameterMm) {
  const d = diameterMm / 1000;
  const area = (Math.PI * d * d) / 4;
  return Math.abs(qM3h) / 3600 / area;
}

/**
 * Centrifugal pump efficiency as a parabola around its best efficiency point (BEP).
 * Clamped to a realistic floor so off-design operation is penalised but stays finite.
 */
export function pumpEfficiency(qPerPump, bepQ, etaMax) {
  const r = (qPerPump - bepQ) / bepQ;
  return Math.max(0.35, etaMax * (1 - 0.9 * r * r));
}

/**
 * Operating point of `n` identical pumps in parallel against a system curve
 * H_sys(Q) = Hs + hf(Q). Pump curve per pump: H = H0 · s² − a · (Q/n)²,
 * where s is relative speed (VSD), giving affinity-law behaviour.
 * Solved by bisection on total flow.
 */
export function operatingPoint({ n, H0, a, speed = 1 }, Hs, pipe) {
  if (n <= 0) return { Q: 0, H: Hs };
  const shutoff = H0 * speed * speed;
  if (shutoff <= Hs) return { Q: 0, H: Hs };
  const f = (Q) => shutoff - a * Math.pow(Q / n, 2) - (Hs + headloss(Q, pipe.diameter, pipe.length, pipe.C));
  let lo = 0;
  let hi = n * Math.sqrt(shutoff / a);
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) > 0) lo = mid;
    else hi = mid;
  }
  const Q = (lo + hi) / 2;
  return { Q, H: Hs + headloss(Q, pipe.diameter, pipe.length, pipe.C) };
}

/** Hydraulic (water) power in kW for flow in m³/h against head H. */
export function hydraulicPowerKw(qM3h, H) {
  return (RHO * G * (qM3h / 3600) * H) / 1000;
}

/** Electrical input power in kW given pump and motor efficiencies. */
export function electricalPowerKw(qM3h, H, etaPump, etaMotor = 0.95) {
  return hydraulicPowerKw(qM3h, H) / (etaPump * etaMotor);
}
