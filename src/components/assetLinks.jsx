import { useCallback, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, MapPin } from 'lucide-react';
import { byId, plants, stations, reservoirs, zones } from '../sim/network.js';
import { f0, compact } from '../utils/format.js';

/** Which page documents each kind of asset. */
export function assetKind(id = '') {
  if (id.startsWith('WTP')) return { path: '/plants', label: 'Treatment plant page' };
  if (id.startsWith('PS')) return { path: '/stations', label: 'Pumping station page' };
  if (id.startsWith('R-')) return { path: '/reservoirs', label: 'Reservoir page' };
  if (id.startsWith('Z-')) return { path: '/monitoring', label: 'District pressure & flow page' };
  if (id.startsWith('PL')) return { path: '/pipelines', label: 'Pipeline register' };
  return null;
}

export const detailsHref = (id) => {
  const k = assetKind(id);
  return k ? `${k.path}?asset=${encodeURIComponent(id)}#asset-detail` : '/';
};
/** Network Twin with an asset selected, on the default (schematic) view. */
export const twinHref = (id) => `/network?focus=${encodeURIComponent(id)}`;
/** The same, on the geographic map and zoomed to the asset. */
export const mapHref = (id) => `${twinHref(id)}&view=map`;

const nameOf = (id) => byId[id]?.short ?? byId[id]?.name ?? id;

/** One-paragraph description of an asset, built from the network model. */
export function describeAsset(id) {
  const a = byId[id];
  if (!a) return '';
  if (id.startsWith('WTP')) {
    return `${a.name} draws from ${a.source} and treats up to ${compact(a.capacityM3d)} m³/day using ${a.type.toLowerCase()}. Commissioned in ${a.commissioned}, it feeds ${nameOf(a.station)}.`;
  }
  if (id.startsWith('PS')) {
    const feeds = a.to ? nameOf(a.to) : 'the network';
    return `${a.kind} station with ${a.pumpCount} × ${f0(a.motorKw)} kW pumps (${a.dutyPumps} duty${a.vsd ? ', variable speed' : ''}), lifting water from ${a.from ? nameOf(a.from) : 'its source'} to ${feeds}.`;
  }
  if (id.startsWith('R-')) {
    const fedBy = stations.filter((s) => s.to === id).map((s) => s.short);
    const supplies = zones.filter((z) => z.reservoir === id).map((z) => z.name);
    return `${a.construction} storage of ${f0(a.capacity)} m³ with top water level at ${f0(a.elevation + a.maxLevel)} m a.s.l. Fed by ${fedBy.join(', ') || 'gravity'}; supplies ${supplies.join(', ') || 'downstream boosters'}.`;
  }
  if (id.startsWith('Z-')) {
    return `District metered area serving about ${compact(a.population)} people through ${compact(a.connections)} connections, supplied from ${nameOf(a.reservoir)} via the ${byId[a.pipeline]?.name ?? a.pipeline}.`;
  }
  if (id.startsWith('PL')) {
    return `${a.role} main, DN${a.diameter} ${a.material.toLowerCase()}, ${a.length} km long, laid in ${a.year}. Carries water from ${nameOf(a.from)} to ${nameOf(a.to)}.`;
  }
  return '';
}

/** Selected asset kept in the URL (?asset=ID), so map links can open a page on a given asset. */
export function useAssetParam(list, fallback) {
  const [params, setParams] = useSearchParams();
  const raw = params.get('asset');
  const id = list.some((x) => x.id === raw) ? raw : fallback;
  const setId = useCallback((next) => setParams((p) => { const q = new URLSearchParams(p); q.set('asset', next); return q; }, { replace: true }), [setParams]);
  return [id, setId, raw];
}

/** Scroll to the detail section once when the page is opened from a map link. */
export function useScrollToDetail(raw) {
  const done = useRef(false);
  useEffect(() => {
    if (!raw || done.current) return;
    done.current = true;
    const t = setTimeout(() => {
      const el = document.getElementById(`asset-${raw}`) ?? document.getElementById('asset-detail');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        el.classList.add('asset-flash');
        setTimeout(() => el.classList.remove('asset-flash'), 1800);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [raw]);
}

export function DetailsLink({ id, className = 'btn sm primary' }) {
  const k = assetKind(id);
  if (!k) return null;
  return (
    <Link to={detailsHref(id)} className={className}>
      <ArrowUpRight /> Open {k.label.toLowerCase()}
    </Link>
  );
}

export function MapLink({ id, className = 'btn sm' }) {
  return (
    <Link to={mapHref(id)} className={className} title={`Show ${nameOf(id)} on the network map`}>
      <MapPin /> Show on map
    </Link>
  );
}

export const ALL_ASSETS = [...plants, ...stations, ...reservoirs, ...zones];

/** Tabs for the asset pages, with the asset's description and a link back to the map. */
export function AssetBar({ id, tabs, onChange, TabsComponent }) {
  return (
    <div id="asset-detail" className="asset-bar">
      {tabs && <TabsComponent tabs={tabs} value={id} onChange={onChange} />}
      <div className="asset-bar-info">
        <p className="small muted">{describeAsset(id)}</p>
        <MapLink id={id} />
      </div>
    </div>
  );
}
