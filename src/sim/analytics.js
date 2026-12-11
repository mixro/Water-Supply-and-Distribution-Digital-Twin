// Derived analytics computed from the live simulation state and its history.
import { plants, stations, zones, byId } from './network.js';

/** Average specific energy (kWh per m³ pumped) for each station over the stored history. */
export function stationSec(sim) {
  const out = {};
  for (const s of stations) {
    let kw = 0;
    let q = 0;
    for (const h of sim.history) {
      kw += h[`${s.id}:kw`] ?? 0;
      q += h[`${s.id}:q`] ?? 0;
    }
    out[s.id] = q > 0 ? kw / q : sim.stations[s.id].kwhPerM3;
  }
  return out;
}

/** Stations and plant that water passes through on its way to a reservoir, upstream first. */
export function supplyChain(reservoirId) {
  const chain = [];
  let target = reservoirId;
  for (let guard = 0; guard < 5; guard++) {
    const s = stations.find((x) => x.to === target);
    if (!s) break;
    chain.unshift({ kind: 'station', asset: s });
    if (s.plant) {
      chain.unshift({ kind: 'plant', asset: byId[s.plant] });
      break;
    }
    target = s.from;
  }
  return chain;
}

/**
 * Energy embedded in each cubic metre delivered to customers in each DMA, broken down by
 * stage: raw-water intake, treatment, high-lift / borehole pumping, booster pumping, and the
 * share "wasted" on water that leaks before reaching a tap.
 */
export function zoneEnergy(sim) {
  const sec = stationSec(sim);
  return zones.map((z) => {
    const zs = sim.zones[z.id];
    const chain = supplyChain(z.reservoir);
    const parts = { intake: 0, treatment: 0, highlift: 0, booster: 0 };
    for (const c of chain) {
      if (c.kind === 'plant') {
        parts.intake += c.asset.intakeKwhPerM3;
        parts.treatment += c.asset.processKwhPerM3;
      } else if (c.asset.kind === 'Booster') parts.booster += sec[c.asset.id];
      else parts.highlift += sec[c.asset.id];
    }
    const perSupplied = parts.intake + parts.treatment + parts.highlift + parts.booster;
    let c = 0;
    let q = 0;
    for (const h of sim.history) {
      c += h[`${z.id}:c`] ?? 0;
      q += h[`${z.id}:q`] ?? 0;
    }
    const deliveredShare = q > 0 ? c / q : zs.inflow > 0 ? zs.consumption / zs.inflow : 1;
    const perDelivered = perSupplied / Math.max(deliveredShare, 0.05);
    return { zone: z, chain, parts, perSupplied, perDelivered, lossesShare: perDelivered - perSupplied, deliveredShare };
  });
}

/** System-wide breakdown of the current electrical load by stage. */
export function energyBreakdown(sim) {
  const highlift = stations.filter((s) => s.kind !== 'Booster').reduce((a, s) => a + sim.stations[s.id].powerKw, 0);
  const booster = stations.filter((s) => s.kind === 'Booster').reduce((a, s) => a + sim.stations[s.id].powerKw, 0);
  const intake = plants.reduce((a, p) => a + sim.plants[p.id].intakeKw, 0);
  const treatment = plants.reduce((a, p) => a + sim.plants[p.id].processKw, 0);
  return { intake, treatment, highlift, booster, total: intake + treatment + highlift + booster };
}

/** Theoretical minimum energy to lift 1 m³ by H metres: ρgH / 3.6e6 (kWh/m³). */
export const idealKwhPerM3 = (H) => (1000 * 9.81 * H) / 3.6e6;
