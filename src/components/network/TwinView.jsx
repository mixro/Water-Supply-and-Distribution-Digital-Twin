import { useState } from 'react';
import NetworkMap from './NetworkMap.jsx';
import GeoMap from './GeoMap.jsx';

export const VIEWS = [
  { id: 'schematic', label: 'Schematic' },
  { id: 'map', label: 'Geographic map' },
];
export const DEFAULT_VIEW = 'schematic';

export function ViewSwitch({ value, onChange }) {
  return (
    <div className="seg" role="group" aria-label="Network view">
      {VIEWS.map((v) => (
        <button key={v.id} className={value === v.id ? 'on' : ''} aria-pressed={value === v.id} onClick={() => onChange(v.id)}>{v.label}</button>
      ))}
    </div>
  );
}

/** The live network with a schematic / map switch, for cards that embed the twin. */
export default function TwinView({ sim, layers, onSelect, height = 460 }) {
  const [view, setView] = useState(DEFAULT_VIEW);
  return (
    <div className="col twin-view">
      <ViewSwitch value={view} onChange={setView} />
      {view === 'map' ? <GeoMap sim={sim} onSelect={onSelect} layers={layers} height={height} /> : <NetworkMap sim={sim} onSelect={onSelect} layers={layers} />}
    </div>
  );
}
