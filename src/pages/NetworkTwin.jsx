import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSim } from '../sim/SimulationContext.jsx';
import NetworkMap from '../components/network/NetworkMap.jsx';
import GeoMap from '../components/network/GeoMap.jsx';
import { BASEMAPS } from '../sim/geo.js';
import { byId } from '../sim/network.js';
import Inspector from '../components/network/Inspector.jsx';
import EnergyByZone from '../components/EnergyByZone.jsx';
import { Card, PageIntro } from '../components/ui.jsx';
import { zoneEnergy, energyBreakdown } from '../sim/analytics.js';
import { Map as MapIcon } from 'lucide-react';
import { iconForAsset } from '../components/icons/assetIcons.js';
import { f0, f2 } from '../utils/format.js';

const LAYERS = [
  { id: 'flow', label: 'Flow animation' },
  { id: 'labels', label: 'Labels' },
  { id: 'pressure', label: 'Pressure halos' },
  { id: 'truth', label: 'Ground-truth leaks' },
];

function JourneyPanel({ sim }) {
  const rows = zoneEnergy(sim);
  const b = energyBreakdown(sim);
  const T = sim.totals;
  return (
    <div className="col" style={{ gap: 12 }}>
      <div>
        <div className="tiny muted">System energy intensity</div>
        <div className="mono" style={{ fontSize: 30 }}>
          {f2(sim.rolling.kwhPerM3)} <span className="small muted">kWh/m³ delivered (24 h)</span>
        </div>
        <div className="small muted">
          {f0(b.total)} kW drawn now to supply {f0(T.supplied)} m³/h, of which {f0(T.consumption)} m³/h reaches customers.
        </div>
      </div>
      <table className="t">
        <thead>
          <tr><th>Stage</th><th className="num">kW</th><th className="num">Share</th></tr>
        </thead>
        <tbody>
          {[
            ['Raw-water intake', b.intake],
            ['Treatment process', b.treatment],
            ['High-lift & boreholes', b.highlift],
            ['Booster pumping', b.booster],
          ].map(([k, v]) => (
            <tr key={k}><td>{k}</td><td className="num">{f0(v)}</td><td className="num">{b.total ? f0((v / b.total) * 100) : 0} %</td></tr>
          ))}
        </tbody>
      </table>
      <div className="small muted">
        Click any plant, pump station, reservoir, pipe or district on the map to inspect it, change pump modes or inject a leak.
      </div>
      <div className="tiny muted">Most energy-intensive DMA: <strong style={{ color: 'var(--text)' }}>{rows.sort((a, c) => c.perDelivered - a.perDelivered)[0].zone.name}</strong></div>
    </div>
  );
}

export default function NetworkTwin() {
  const { sim } = useSim();
  const [params] = useSearchParams();
  const focusParam = params.get('focus');
  const focus = focusParam && byId[focusParam] ? focusParam : null;
  const [selected, setSelected] = useState(focus);
  useEffect(() => { if (focus) setSelected(focus); }, [focus]);
  const [layers, setLayers] = useState({ flow: true, labels: true, pressure: true, truth: false });
  const [view, setView] = useState('map');
  const [basemap, setBasemap] = useState('canvas');

  return (
    <>
      <PageIntro
        title="Network twin"
        icon={MapIcon}
        right={
          <div className="seg" role="group" aria-label="Map layers">
            {LAYERS.map((l) => (
              <button key={l.id} className={layers[l.id] ? 'on' : ''} onClick={() => setLayers({ ...layers, [l.id]: !layers[l.id] })}>
                {l.label}
              </button>
            ))}
          </div>
        }
      >
        Water moving from the treatment works through the high-lift and booster stations, into service reservoirs and out
        through the distribution feeders to each district. Droplet speed follows the modelled pipe velocity; their number
        follows the flow rate.
      </PageIntro>

      <div className="grid g-main-side">
        <Card flush>
          <div className="row wrap" style={{ padding: '10px 10px 0', justifyContent: 'space-between' }}>
            <div className="seg" role="group" aria-label="View">
              <button className={view === 'map' ? 'on' : ''} onClick={() => setView('map')}>Geographic map</button>
              <button className={view === 'schematic' ? 'on' : ''} onClick={() => setView('schematic')}>Schematic</button>
            </div>
            {view === 'map' && (
              <div className="seg" role="group" aria-label="Basemap">
                {Object.entries(BASEMAPS).map(([k, b]) => (
                  <button key={k} className={basemap === k ? 'on' : ''} onClick={() => setBasemap(k)}>{b.label}</button>
                ))}
              </div>
            )}
          </div>
          <div style={{ padding: 10 }}>
            {view === 'map' ? (
              <GeoMap sim={sim} selected={selected} onSelect={setSelected} layers={layers} basemap={basemap} height={600} focus={focus} />
            ) : (
              <NetworkMap sim={sim} selected={selected} onSelect={setSelected} layers={layers} />
            )}
          </div>
          <div className="legend" style={{ padding: '0 16px 14px' }}>
            <span><span className="swatch line" style={{ background: 'var(--water)' }} />Transmission main</span>
            <span><span className="swatch line" style={{ background: 'var(--water-2)' }} />Distribution feeder</span>
            <span><span className="swatch" style={{ background: 'var(--good)' }} />Pressure normal</span>
            <span><span className="swatch" style={{ background: 'var(--warn)' }} />Low pressure</span>
            <span><span className="swatch" style={{ background: 'var(--crit)' }} />Leak alarm / no supply</span>
            <span className="muted">Line width ∝ pipe diameter{view === 'map' ? ' · positions approximate' : ''}</span>
          </div>
        </Card>
        <Card icon={selected ? iconForAsset(selected) : 'energy'} tone={selected ? 'water' : 'energy'} title={selected ? 'Asset inspector' : 'Water journey & energy'} right={selected && <button className="btn sm" onClick={() => setSelected(null)}>Close</button>}>
          {selected ? <Inspector id={selected} /> : <JourneyPanel sim={sim} />}
        </Card>
      </div>

      <Card icon="zone" title="Energy embedded in each m³ delivered, by district" sub="48 h average specific energy of every stage on the supply path, grossed up for water lost before the customer tap">
        <EnergyByZone rows={zoneEnergy(sim)} />
      </Card>
    </>
  );
}
