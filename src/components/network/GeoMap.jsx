import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, TileLayer, Polyline, Marker, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { plants, stations, reservoirs, zones, pipelines, byId } from '../../sim/network.js';
import { useTheme } from '../../theme/ThemeContext.jsx';
import { useCompact } from '../../theme/useMediaQuery.js';
import { GEO, GEO_PATHS, GEO_CENTER, GEO_ZOOM, BASEMAPS } from '../../sim/geo.js';
import { ICON_SVG, iconForAsset } from '../icons/assetIcons.js';
import { pipeWidth, pointAlong } from './geometry.js';
import { computeLayout } from './layout.js';
import './geomap.css';

const fmt = (x) => (Number.isFinite(x) ? Math.round(x).toLocaleString('en-US') : '–');

function pressureState(p) {
  if (p < 4) return 'crit';
  if (p < 10) return 'warn';
  if (p > 75) return 'serious';
  return 'good';
}

// divIcons are cached by their visual state so markers only re-render when something visible changes
const iconCache = new Map();
function markerIcon(key, html, size = 38, delta = [0, 0]) {
  const k = `${key}|${delta[0]},${delta[1]}`;
  if (!iconCache.has(k)) {
    iconCache.set(k, L.divIcon({ className: 'gm-wrap', html, iconSize: [size, size], iconAnchor: [size / 2 - delta[0], size / 2 - delta[1]] }));
  }
  return iconCache.get(k);
}

function assetIcon(id, state, selected, size = 38, delta) {
  const type = iconForAsset(id);
  let extra = '';
  let cls = state.cls ?? '';
  if (type === 'reservoir') {
    const lvl = Math.round(state.pct * 20) * 5;
    extra = `<span class="gm-level"><span style="height:${lvl}%"></span></span>`;
    cls += ` lvl-${lvl}`;
  }
  const spin = state.spin ? 'spinning' : '';
  const zsize = type === 'zone' ? size + 4 : size;
  const key = `${id}|${cls}|${spin}|${selected}|${extra}|${zsize}`;
  const html = `<div class="gm-marker gm-${type} ${cls} ${spin} ${selected ? 'selected' : ''}"><span class="gm-halo"></span><span class="gm-core">${ICON_SVG[type]}</span>${extra}</div>`;
  return markerIcon(key, html, zsize, delta);
}

function leakIcon(status) {
  return markerIcon(
    `leak|${status}`,
    `<div class="gm-leak ${status}"><span class="r1"></span><span class="r2"></span><span class="gm-core">${ICON_SVG.leak}</span></div>`,
    34,
  );
}

/** Moves dashes and droplets along each pipe in proportion to the modelled velocity. */
function FlowAnimator({ layers, live, enabled }) {
  const map = useMap();
  useEffect(() => {
    if (!enabled) return undefined;
    const drops = {};
    const offsets = {};
    const phases = {};
    let raf;
    let last = performance.now();
    const NS = 'http://www.w3.org/2000/svg';
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const zoomScale = Math.pow(2, map.getZoom() - GEO_ZOOM);
      for (const p of pipelines) {
        const layer = layers.current[p.id];
        const el = layer?.getElement?.();
        const st = live.current[p.id];
        if (!el || !st) continue;
        const speed = st.q > 1 ? (14 + st.v * 26) * Math.min(2.5, Math.sqrt(zoomScale)) : 0;
        offsets[p.id] = ((offsets[p.id] ?? 0) - speed * dt) % 1000;
        el.style.strokeDashoffset = offsets[p.id].toFixed(2);
        el.style.opacity = st.q > 1 ? 1 : 0;
        const parent = el.parentNode;
        if (!parent) continue;
        if (!drops[p.id] || drops[p.id][0].parentNode !== parent) {
          drops[p.id]?.forEach((c) => c.remove());
          drops[p.id] = Array.from({ length: 7 }, () => {
            const c = document.createElementNS(NS, 'circle');
            c.setAttribute('class', 'gm-drop');
            c.setAttribute('r', Math.max(2.2, pipeWidth(p.diameter) * 0.45).toFixed(1));
            parent.appendChild(c);
            return c;
          });
        }
        const L0 = el.getTotalLength();
        if (!L0) continue;
        phases[p.id] = ((phases[p.id] ?? Math.random()) + (speed * 1.6 * dt) / L0) % 1;
        const n = st.q > 1 ? Math.min(7, Math.max(1, Math.round(Math.log10(st.q) * 2.2 - 2))) : 0;
        drops[p.id].forEach((c, i) => {
          if (i >= n) {
            c.setAttribute('opacity', 0);
            return;
          }
          const f = (phases[p.id] + i / n) % 1;
          const pt = el.getPointAtLength(f * L0);
          c.setAttribute('cx', pt.x.toFixed(1));
          c.setAttribute('cy', pt.y.toFixed(1));
          c.setAttribute('opacity', Math.min(1, Math.sin(f * Math.PI) * 2.2).toFixed(2));
        });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      Object.values(drops).forEach((arr) => arr.forEach((c) => c.remove()));
    };
  }, [map, layers, live, enabled]);
  return null;
}

function MapEvents({ onSelect, onZoom }) {
  const map = useMapEvents({ click: () => onSelect?.(null), zoomend: () => onZoom(map.getZoom()) });
  return null;
}

// Minimum zoom at which each asset's label appears, so the dense city centre stays legible
const labelZoom = (id) => (id.startsWith('PS') ? 12 : id.startsWith('R-') ? 11 : 0);

const VIEWS = {
  network: { label: 'Whole network', bounds: () => L.latLngBounds(Object.values(GEO)).pad(0.06) },
  city: { label: 'City centre', bounds: () => L.latLngBounds([GEO['Z-MBZ'], GEO['Z-TEM'], GEO['Z-KGB'], GEO['R-KIM']]).pad(0.12) },
  sources: { label: 'River works', bounds: () => L.latLngBounds([GEO['WTP-RC'], GEO['WTP-RJ'], GEO['PS-RC'], GEO['PS-RJ']]).pad(0.5) },
};

function ViewButtons() {
  const map = useMap();
  return (
    <div className="gm-views">
      {Object.entries(VIEWS).map(([k, v]) => (
        <button key={k} onClick={(e) => { e.stopPropagation(); map.flyToBounds(v.bounds(), { duration: 1.1 }); }}>{v.label}</button>
      ))}
    </div>
  );
}

function FocusOn({ id }) {
  const map = useMap();
  useEffect(() => {
    if (!id) return;
    const t = setTimeout(() => {
      if (GEO_PATHS[id]) map.flyToBounds(L.latLngBounds(GEO_PATHS[id]).pad(0.25), { duration: 1.2, maxZoom: 14 });
      else if (GEO[id]) map.flyTo(GEO[id], Math.max(map.getZoom(), 13), { duration: 1.2 });
    }, 350);
    return () => clearTimeout(t);
  }, [id, map]);
  return null;
}

function FitOnce() {
  const map = useMap();
  useEffect(() => {
    map.fitBounds(L.latLngBounds(Object.values(GEO)).pad(0.06));
  }, [map]);
  return null;
}

const PIPE_DARK = { casing: '#03070d', casingOpacity: 0.9, core: '#0e5a85', idle: '#1c2a3d', trans: '#22d3ee', dist: '#7fe3f5' };
const PIPE_LIGHT = { casing: '#ffffff', casingOpacity: 0.95, core: '#9fd3ee', idle: '#c9d4e0', trans: '#0284c7', dist: '#0891b2' };

export default function GeoMap({ sim, selected, onSelect, layers: lay = {}, basemap = 'canvas', height = 560, interactive = true, focus = null }) {
  const { flow = true, labels: labelsOn = true, truth = false, pressure = true } = lay;
  const compact = useCompact();
  const flowLayers = useRef({});
  const live = useRef({});
  const [zoom, setZoom] = useState(GEO_ZOOM);
  // on phones the whole-network view is too dense for permanent labels: show them once zoomed in
  const labels = labelsOn && (!compact || zoom >= 12);
  const size = zoom <= 10 ? (compact ? 24 : 28) : zoom === 11 ? 32 : 38;
  const layout = useMemo(() => computeLayout(zoom, size + 4, labelZoom), [zoom, size]);
  const d = (id) => layout.delta[id] ?? [0, 0];
  const haloSize = Math.min(320, Math.round(70 * Math.pow(2, zoom - 10)));
  live.current = Object.fromEntries(pipelines.map((p) => [p.id, { v: sim.pipelines[p.id].velocity ?? 0, q: sim.pipelines[p.id].flow ?? 0 }]));
  const { theme } = useTheme();
  const light = theme === 'light';
  const pal = light ? PIPE_LIGHT : PIPE_DARK;
  const rawBase = BASEMAPS[basemap] ?? BASEMAPS.canvas;
  const base = light && rawBase.lightUrl ? { ...rawBase, url: rawBase.lightUrl, overlay: rawBase.lightOverlay } : rawBase;
  const tileKey = `${basemap}-${light && rawBase.lightUrl ? 'light' : 'dark'}`;
  const openLeaks = sim.leaks.filter((l) => l.status !== 'repaired' && (truth || l.status !== 'undetected'));
  const click = (id) => ({ click: (e) => { L.DomEvent.stopPropagation(e); onSelect?.(id); } });
  const dash = useMemo(() => Object.fromEntries(pipelines.map((p) => { const w = pipeWidth(p.diameter) * 0.8; return [p.id, `${Math.max(4, w * 1.3).toFixed(0)} ${Math.max(9, w * 2.6).toFixed(0)}`]; })), []);

  const label = (id, title, value) => {
    const pl = labels ? layout.labels[id] : null;
    if (pl)
      return (
        <Tooltip key={`perm-${pl.dir}-${pl.offset.join(',')}`} permanent direction={pl.dir} offset={pl.offset} className="gm-label" interactive={false}>
          <strong>{title}</strong>
          {value && <span>{value}</span>}
        </Tooltip>
      );
    // label suppressed to avoid overlap: still available on hover
    const [dx, dy] = d(id);
    return (
      <Tooltip key="hover" direction="top" offset={[dx, dy - 18]} className="gm-label" interactive={false}>
        <strong>{title}</strong>
        {value && <span>{value}</span>}
      </Tooltip>
    );
  };

  return (
    <div className="geomap" style={{ height }}>
      <MapContainer center={GEO_CENTER} zoom={GEO_ZOOM} zoomControl={interactive} scrollWheelZoom={interactive} dragging={interactive} doubleClickZoom={interactive} attributionControl style={{ height: '100%', width: '100%' }} preferCanvas={false}>
        <TileLayer key={tileKey} url={base.url} attribution={base.attribution} maxZoom={19} maxNativeZoom={base.maxZoom} />
        {base.overlay && <TileLayer key={`${tileKey}-ref`} url={base.overlay} maxZoom={19} maxNativeZoom={base.maxZoom} zIndex={2} className="gm-ref" />}
        <FitOnce />
        <FocusOn id={focus} />
        <MapEvents onSelect={onSelect} onZoom={setZoom} />
        {interactive && <ViewButtons />}

        {/* pressure halos */}
        {pressure &&
          zones.map((z) => (
            <Marker
              key={`halo-${z.id}`}
              position={GEO[z.id]}
              interactive={false}
              icon={markerIcon(`halo-${pressureState(sim.zones[z.id].pressure)}-${haloSize}`, `<div class="gm-zone-halo ${pressureState(sim.zones[z.id].pressure)}"></div>`, haloSize)}
            />
          ))}

        {/* pipelines: casing, core and animated flow */}
        {pipelines.map((p) => {
          const ps = sim.pipelines[p.id];
          const w = pipeWidth(p.diameter) * 0.8;
          const active = (ps.flow ?? 0) > 1;
          const isSel = selected === p.id;
          return (
            <Fragment key={p.id}>
              <Polyline positions={GEO_PATHS[p.id]} pathOptions={{ color: isSel ? '#fbb315' : pal.casing, weight: w + 4, opacity: pal.casingOpacity, lineCap: 'round', className: 'gm-casing' }} eventHandlers={click(p.id)}>
                <Tooltip sticky className="gm-tip">{`${p.name} · ${fmt(ps.flow)} m³/h · ${(ps.velocity ?? 0).toFixed(2)} m/s`}</Tooltip>
              </Polyline>
              <Polyline positions={GEO_PATHS[p.id]} interactive={false} pathOptions={{ color: active ? pal.core : pal.idle, weight: w, opacity: 1, lineCap: 'round' }} />
              {flow && (
                <Polyline
                  ref={(l) => { if (l) flowLayers.current[p.id] = l; }}
                  positions={GEO_PATHS[p.id]}
                  interactive={false}
                  pathOptions={{ color: p.role === 'Distribution' ? pal.dist : pal.trans, weight: Math.max(1.6, w * 0.5), opacity: 1, lineCap: 'round', dashArray: dash[p.id], className: 'gm-flow' }}
                />
              )}
            </Fragment>
          );
        })}
        <FlowAnimator layers={flowLayers} live={live} enabled={flow} />

        {/* treatment works */}
        {plants.map((p) => {
          const ps = sim.plants[p.id];
          return (
            <Marker key={p.id} position={GEO[p.id]} icon={assetIcon(p.id, { cls: ps.production > 0 ? 'on' : 'off' }, selected === p.id, size, d(p.id))} eventHandlers={click(p.id)}>
              {label(p.id, p.short, `${fmt(ps.production)} m³/h`)}
            </Marker>
          );
        })}

        {/* reservoirs */}
        {reservoirs.map((r) => {
          const rs = sim.reservoirs[r.id];
          const cls = rs.pct < 0.15 ? 'warn' : 'on';
          return (
            <Marker key={r.id} position={GEO[r.id]} icon={assetIcon(r.id, { cls, pct: rs.pct }, selected === r.id, size, d(r.id))} eventHandlers={click(r.id)}>
              {label(r.id, r.short, `${(rs.pct * 100).toFixed(0)} % · ${rs.trend >= 0 ? '▲' : '▼'}`)}
            </Marker>
          );
        })}

        {/* pumping stations */}
        {stations.map((s) => {
          const st = sim.stations[s.id];
          const fault = st.pumps.some((p) => p.fault);
          return (
            <Marker key={s.id} position={GEO[s.id]} icon={assetIcon(s.id, { cls: `${st.running ? 'on' : 'off'} ${fault ? 'fault' : ''}`, spin: st.running > 0 }, selected === s.id, size, d(s.id))} eventHandlers={click(s.id)}>
              {label(s.id, s.short, `${st.running}/${s.pumpCount} · ${fmt(st.powerKw)} kW`)}
            </Marker>
          );
        })}

        {/* districts */}
        {zones.map((z) => {
          const zs = sim.zones[z.id];
          return (
            <Marker key={z.id} position={GEO[z.id]} icon={assetIcon(z.id, { cls: `p-${pressureState(zs.pressure)}` }, selected === z.id, size, d(z.id))} eventHandlers={click(z.id)}>
              {label(z.id, z.name, `${fmt(zs.inflow)} m³/h · ${zs.pressure.toFixed(0)} m`)}
            </Marker>
          );
        })}

        {/* leaks */}
        {openLeaks.map((l) => {
          const pos = l.type === 'transmission' ? pointAlong(GEO_PATHS[l.target], l.position) : [GEO[l.target][0] - 0.012, GEO[l.target][1] + 0.014];
          return (
            <Marker key={l.id} position={pos} icon={leakIcon(l.status)} eventHandlers={click(l.target)} zIndexOffset={1000}>
              <Tooltip direction="top" offset={[0, -14]} className="gm-tip">{`${l.id} · ${l.status === 'undetected' ? 'undetected (ground truth)' : l.status} · ${fmt(l.estimate?.rate ?? l.rate)} m³/h`}</Tooltip>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
