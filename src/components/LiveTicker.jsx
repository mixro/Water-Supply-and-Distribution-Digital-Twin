import { useSim } from '../sim/SimulationContext.jsx';
import { stations, reservoirs, zones, plants } from '../sim/network.js';
import AssetIcon from './icons/AssetIcon.jsx';

const fmt = (x, d = 0) => (Number.isFinite(x) ? x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–');

/** Scrolling strip of the latest SCADA readings across the network. */
export default function LiveTicker() {
  const { sim, running } = useSim();
  const items = [
    ...plants.map((p) => ({ id: p.id, icon: 'plant', k: p.short, v: `${fmt(sim.plants[p.id].production)} m³/h` })),
    ...stations.map((s) => ({ id: s.id, icon: 'pump', k: s.short, v: `${sim.stations[s.id].running}/${s.pumpCount} · ${fmt(sim.stations[s.id].powerKw)} kW` })),
    ...reservoirs.map((r) => ({ id: r.id, icon: 'reservoir', k: r.short, v: `${fmt(sim.reservoirs[r.id].pct * 100)} % ${sim.reservoirs[r.id].trend >= 0 ? '▲' : '▼'}` })),
    ...zones.map((z) => ({ id: z.id, icon: 'zone', k: z.name, v: `${fmt(sim.zones[z.id].meterFlow)} m³/h · ${fmt(sim.zones[z.id].meterPressure, 1)} m` })),
    { id: 'kwh', icon: 'energy', k: 'System', v: `${fmt(sim.totals.kwhPerM3, 2)} kWh/m³ now` },
  ];
  const row = (suffix) =>
    items.map((it) => (
      <span key={it.id + suffix} className="tick-item">
        <AssetIcon name={it.icon} size={13} />
        <span className="tick-k">{it.k}</span>
        <span className="tick-v">{it.v}</span>
      </span>
    ));
  return (
    <div className={`ticker ${running ? '' : 'paused'}`} aria-label="Live SCADA readings">
      <span className="ticker-tag">
        <span className="live-dot" /> SCADA LIVE
      </span>
      <div className="ticker-track">
        <div className="ticker-move">
          {row('a')}
          {row('b')}
        </div>
      </div>
    </div>
  );
}
