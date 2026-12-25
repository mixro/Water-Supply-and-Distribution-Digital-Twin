import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSim } from '../sim/SimulationContext.jsx';
import NetworkMap from '../components/network/NetworkMap.jsx';
import GeoMap from '../components/network/GeoMap.jsx';
import { BASEMAPS } from '../sim/geo.js';
import { byId } from '../sim/network.js';
import { ViewSwitch, VIEWS, DEFAULT_VIEW } from '../components/network/TwinView.jsx';
import Inspector from '../components/network/Inspector.jsx';
import EnergyByZone from '../components/EnergyByZone.jsx';
import { Card, PageIntro } from '../components/ui.jsx';
import { zoneEnergy, energyBreakdown } from '../sim/analytics.js';
import { useUpright } from '../theme/useMediaQuery.js';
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
        Click any plant, pump station, reservoir, pipe or district to inspect it, change pump modes or inject a leak.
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
  const viewParam = params.get('view');
  const [view, setView] = useState(VIEWS.some((v) => v.id === viewParam) ? viewParam : DEFAULT_VIEW);
  const [basemap, setBasemap] = useState('canvas');
  const upright = useUpright();
  const inspector = useRef(null);
  // on a small screen the inspector is below the drawing, so bring it into view
  const pick = (id) => {
    setSelected(id);
    if (id && upright) requestAnimationFrame(() => inspector.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  return (
    <>
      <PageIntro
        title="Network twin"
        icon={MapIcon}
        right={
          <div className="seg layer-seg" role="group" aria-label="Map layers">
            {LAYERS.map((l) => (
              <button key={l.id} className={layers[l.id] ? 'on' : ''} aria-pressed={layers[l.id]} onClick={() => setLayers({ ...layers, [l.id]: !layers[l.id] })}>
                {l.label}
              </button>
            ))}
          </div>
        }
      >
        Water moves from the treatment works through pumping stations and reservoirs to each district. Faster droplets mean
        faster flow, and more droplets mean more water.
      </PageIntro>

      <div className="grid g-main-side">
        <Card flush>
          <div className="row wrap" style={{ padding: '10px 10px 0', justifyContent: 'space-between' }}>
            <ViewSwitch value={view} onChange={setView} />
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
              <GeoMap sim={sim} selected={selected} onSelect={pick} layers={layers} basemap={basemap} height={600} focus={focus} />
            ) : (
              <NetworkMap sim={sim} selected={selected} onSelect={pick} layers={layers} />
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
        <div ref={inspector} className="inspector-slot">
        <Card icon={selected ? iconForAsset(selected) : 'energy'} tone={selected ? 'water' : 'energy'} title={selected ? 'Asset inspector' : 'Water journey & energy'} right={selected && <button className="btn sm" onClick={() => setSelected(null)}>Close</button>}>
          {selected ? <Inspector id={selected} /> : <JourneyPanel sim={sim} />}
        </Card>
        </div>
      </div>

      <Card icon="zone" title="Energy embedded in each m³ delivered, by district" sub="48 h average specific energy of every stage on the supply path, grossed up for water lost before the customer tap">
        <EnergyByZone rows={zoneEnergy(sim)} />
      </Card>
    </>
  );
}
