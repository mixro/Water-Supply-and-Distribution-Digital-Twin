import { useEffect, useMemo, useRef } from 'react';
import { MAP, plants, stations, reservoirs, zones, pipelines, byId } from '../../sim/network.js';
import { smoothPath, pipeWidth, pointAlong } from './geometry.js';
import './network.css';

const fmt = (x) => (Number.isFinite(x) ? Math.round(x).toLocaleString('en-US') : '–');

function pressureColor(p) {
  if (p < 4) return 'var(--crit)';
  if (p < 10) return 'var(--warn)';
  if (p > 75) return 'var(--serious)';
  return 'var(--good)';
}

function pipeColor(role) {
  if (role === 'Distribution') return '#5ccfe6';
  return '#22d3ee';
}

/**
 * Animated schematic of the network. Water movement is drawn by a requestAnimationFrame loop:
 * dashes and droplets advance along each pipe at a screen speed proportional to the real
 * mean velocity in that pipe, and the number of droplets scales with the flow rate.
 */
export default function NetworkMap({ sim, selected, onSelect, layers = {}, height }) {
  const { flow = true, labels = true, truth = false, pressure = true } = layers;
  const dashRefs = useRef({});
  const pathRefs = useRef({});
  const dropRefs = useRef({});
  const live = useRef({});

  const paths = useMemo(() => Object.fromEntries(pipelines.map((p) => [p.id, smoothPath(p.path)])), []);

  // latest hydraulic state for the animation loop
  live.current = Object.fromEntries(
    pipelines.map((p) => {
      const ps = sim.pipelines[p.id];
      return [p.id, { v: ps.velocity ?? 0, q: ps.flow ?? 0 }];
    }),
  );

  useEffect(() => {
    if (!flow) return undefined;
    let raf;
    let last = performance.now();
    const offsets = {};
    const phases = {};
    const lengths = {};
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      for (const p of pipelines) {
        const st = live.current[p.id];
        if (!st) continue;
        const speed = st.q > 1 ? 14 + st.v * 26 : 0; // screen px / s
        offsets[p.id] = ((offsets[p.id] ?? 0) - speed * dt) % 1000;
        const dash = dashRefs.current[p.id];
        if (dash) {
          dash.setAttribute('stroke-dashoffset', offsets[p.id].toFixed(2));
          dash.style.opacity = st.q > 1 ? 1 : 0;
        }
        const path = pathRefs.current[p.id];
        const drops = dropRefs.current[p.id];
        if (path && drops) {
          lengths[p.id] ??= path.getTotalLength();
          const L = lengths[p.id];
          phases[p.id] = ((phases[p.id] ?? Math.random()) + (speed * 1.6 * dt) / L) % 1;
          const n = st.q > 1 ? Math.min(drops.length, Math.max(1, Math.round(Math.log10(st.q) * 2.2 - 2))) : 0;
          drops.forEach((el, i) => {
            if (!el) return;
            if (i >= n) {
              el.setAttribute('opacity', 0);
              return;
            }
            const f = (phases[p.id] + i / n) % 1;
            const pt = path.getPointAtLength(f * L);
            el.setAttribute('cx', pt.x.toFixed(1));
            el.setAttribute('cy', pt.y.toFixed(1));
            el.setAttribute('opacity', Math.min(1, Math.sin(f * Math.PI) * 2.2).toFixed(2));
          });
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [flow]);

  const openLeaks = sim.leaks.filter((l) => l.status !== 'repaired' && (truth || l.status !== 'undetected'));
  const sel = (id) => (selected === id ? 'selected' : '');
  const click = (id) => (e) => {
    e.stopPropagation();
    onSelect?.(id);
  };

  return (
    <div className="netmap-scroll">
    <svg
      className="netmap"
      viewBox={`0 0 ${MAP.width} ${MAP.height}`}
      preserveAspectRatio="xMidYMid meet"
      style={{ height: height ?? 'auto' }}
      onClick={() => onSelect?.(null)}
      role="img"
      aria-label="Animated schematic of the water network: treatment plants, pumping stations, reservoirs, pipelines and consumer zones"
    >
      <defs>
        <pattern id="grid" width="25" height="25" patternUnits="userSpaceOnUse">
          <path d="M25 0H0V25" fill="none" stroke="rgba(117,144,178,0.07)" strokeWidth="1" />
        </pattern>
        <linearGradient id="ocean" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" style={{ stopColor: 'var(--map-ocean-1)', stopOpacity: 0.9 }} />
          <stop offset="1" style={{ stopColor: 'var(--map-ocean-2)' }} />
        </linearGradient>
        <radialGradient id="glow">
          <stop offset="0" stopColor="#22d3ee" stopOpacity="0.9" />
          <stop offset="1" stopColor="#22d3ee" stopOpacity="0" />
        </radialGradient>
        <filter id="soft" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        {reservoirs.map((r) => (
          <clipPath key={r.id} id={`clip-${r.id}`}>
            <rect x={r.x - 17} y={r.y - 15} width="34" height="30" rx="5" />
          </clipPath>
        ))}
      </defs>

      {/* base map */}
      <rect width={MAP.width} height={MAP.height} style={{ fill: 'var(--map-bg)' }} />
      <rect width={MAP.width} height={MAP.height} fill="url(#grid)" />
      <path d="M790,0 C805,90 788,180 806,250 C832,322 902,360 940,420 C966,462 984,520 1000,545 L1000,0 Z" fill="url(#ocean)" />
      <path d="M790,0 C805,90 788,180 806,250 C832,322 902,360 940,420 C966,462 984,520 1000,545" fill="none" style={{ stroke: 'var(--map-river)' }} strokeWidth="1.5" />
      <text x="905" y="150" className="map-label ocean">INDIAN OCEAN</text>
      <path d="M0,40 C40,70 18,150 46,210 C70,262 30,330 44,380 C58,430 22,500 40,650" fill="none" style={{ stroke: 'var(--map-river)' }} strokeWidth="5" strokeLinecap="round" opacity="0.8" />
      <text x="18" y="560" className="map-label river" transform="rotate(-80 18 560)">RUVU RIVER</text>
      <path d="M520,650 C580,580 620,540 650,505" fill="none" style={{ stroke: 'var(--map-river)' }} strokeWidth="3" opacity="0.7" />

      {/* pressure halos */}
      {pressure &&
        zones.map((z) => {
          const zs = sim.zones[z.id];
          const r = 30 + Math.sqrt(zs.consumption) * 0.75;
          return <circle key={`halo-${z.id}`} cx={z.x} cy={z.y} r={r} fill={pressureColor(zs.pressure)} opacity="0.08" />;
        })}

      {/* pipelines */}
      {pipelines.map((p) => {
        const ps = sim.pipelines[p.id];
        const w = pipeWidth(p.diameter);
        const active = (ps.flow ?? 0) > 1;
        return (
          <g key={p.id} className={`pipe ${sel(p.id)}`} onClick={click(p.id)}>
            <title>{`${p.name}\n${fmt(ps.flow)} m³/h · ${(ps.velocity ?? 0).toFixed(2)} m/s · DN${p.diameter}`}</title>
            <path d={paths[p.id]} className="pipe-hit" strokeWidth={w + 14} />
            <path d={paths[p.id]} className="pipe-shell" strokeWidth={w + 3} />
            <path ref={(el) => (pathRefs.current[p.id] = el)} d={paths[p.id]} className="pipe-core" strokeWidth={w} style={{ stroke: active ? 'var(--pipe-core)' : 'var(--pipe-idle)' }} />
            {flow && (
              <path
                ref={(el) => (dashRefs.current[p.id] = el)}
                d={paths[p.id]}
                className="pipe-flow"
                stroke={pipeColor(p.role)}
                strokeWidth={Math.max(1.5, w * 0.45)}
                strokeDasharray={`${Math.max(4, w * 1.2)} ${Math.max(8, w * 2.4)}`}
              />
            )}
            {flow &&
              Array.from({ length: 7 }).map((_, i) => (
                <circle
                  key={i}
                  ref={(el) => {
                    dropRefs.current[p.id] ??= [];
                    dropRefs.current[p.id][i] = el;
                  }}
                  r={Math.max(2, w * 0.42)}
                  className="drop"
                  opacity="0"
                />
              ))}
          </g>
        );
      })}

      {/* leaks */}
      {openLeaks.map((l) => {
        let x;
        let y;
        if (l.type === 'transmission') [x, y] = pointAlong(byId[l.target].path, l.position);
        else {
          x = byId[l.target].x + 22;
          y = byId[l.target].y - 22;
        }
        const ghost = l.status === 'undetected';
        return (
          <g key={l.id} className={`leak ${ghost ? 'ghost' : ''} ${l.status}`} transform={`translate(${x},${y})`} onClick={click(l.target)}>
            <title>{`${l.id} · ${ghost ? 'undetected (ground truth)' : l.status} · ${fmt(l.rate)} m³/h`}</title>
            <circle r="16" className="leak-ring" />
            <circle r="16" className="leak-ring r2" />
            <path d="M0,-7 C4,-2 5,1 5,3 A5,5 0 0 1 -5,3 C-5,1 -4,-2 0,-7Z" className="leak-drop" />
          </g>
        );
      })}

      {/* treatment plants */}
      {plants.map((p) => {
        const ps = sim.plants[p.id];
        return (
          <g key={p.id} className={`asset plant ${sel(p.id)}`} transform={`translate(${p.x},${p.y})`} onClick={click(p.id)}>
            <title>{`${p.name}\n${fmt(ps.production)} m³/h · ${(ps.utilisation * 100).toFixed(0)} % of capacity`}</title>
            <rect x="-26" y="-20" width="52" height="40" rx="8" className="node-bg" />
            <rect x="-18" y="-6" width="14" height="14" rx="2" className="plant-basin" />
            <rect x="0" y="-6" width="14" height="14" rx="2" className="plant-basin" />
            <rect x="-18" y={8 - 14 * Math.min(1, ps.utilisation)} width="14" height={14 * Math.min(1, ps.utilisation)} className="plant-water" />
            <rect x="0" y={8 - 14 * Math.min(1, ps.utilisation)} width="14" height={14 * Math.min(1, ps.utilisation)} className="plant-water" />
            <path d="M-20,-12 h40" className="plant-roof" />
            {labels && (
              <>
                <text y="34" className="node-name">{p.short}</text>
                <text y="47" className="node-val">{fmt(ps.production)} m³/h</text>
              </>
            )}
          </g>
        );
      })}

      {/* reservoirs */}
      {reservoirs.map((r) => {
        const rs = sim.reservoirs[r.id];
        const h = 30 * rs.pct;
        return (
          <g key={r.id} className={`asset reservoir ${sel(r.id)}`} onClick={click(r.id)}>
            <title>{`${r.name}\n${(rs.pct * 100).toFixed(0)} % · ${fmt(rs.volume)} m³`}</title>
            <rect x={r.x - 21} y={r.y - 19} width="42" height="38" rx="8" className="node-bg" />
            <g clipPath={`url(#clip-${r.id})`}>
              <rect x={r.x - 17} y={r.y - 15} width="34" height="30" style={{ fill: 'var(--map-land)' }} />
              <g transform={`translate(0 ${(r.y + 15 - h).toFixed(1)})`}>
                <g className="wave">
                  <path d={`M${r.x - 60},0 q8.5,-3 17,0 t17,0 t17,0 t17,0 t17,0 t17,0 t17,0 t17,0 V40 H${r.x - 60} Z`} className="tank-water" />
                </g>
              </g>
            </g>
            <rect x={r.x - 17} y={r.y - 15} width="34" height="30" rx="5" className="tank-shell" />
            {labels && (
              <>
                <text x={r.x} y={r.y + 33} className="node-name">{r.short}</text>
                <text x={r.x} y={r.y + 46} className="node-val">{(rs.pct * 100).toFixed(0)} %</text>
              </>
            )}
          </g>
        );
      })}

      {/* pumping stations */}
      {stations.map((s) => {
        const st = sim.stations[s.id];
        const running = st.running > 0;
        const faults = st.pumps.filter((p) => p.fault).length;
        return (
          <g key={s.id} className={`asset station ${sel(s.id)} ${running ? 'on' : 'off'}`} transform={`translate(${s.x},${s.y})`} onClick={click(s.id)}>
            <title>{`${s.name}\n${st.running}/${s.pumpCount} pumps · ${fmt(st.flow)} m³/h · ${fmt(st.powerKw)} kW`}</title>
            <circle r="16" className="node-bg round" />
            <g className="impeller" style={{ animationDuration: `${running ? 1.6 / st.speed : 0}s`, animationPlayState: running ? 'running' : 'paused' }}>
              {[0, 72, 144, 216, 288].map((a) => (
                <path key={a} d="M0,0 C3,-4 3,-9 0,-11 C-1,-7 -2,-3 0,0Z" transform={`rotate(${a})`} />
              ))}
            </g>
            <circle r="2.5" className="hub" />
            {faults > 0 && <circle r="5" cx="13" cy="-13" className="fault-dot" />}
            {labels && (
              <>
                <text y="-24" className="node-name">{s.short}</text>
                <text y="30" className="node-val">{st.running}/{s.pumpCount} · {fmt(st.powerKw)} kW</text>
              </>
            )}
          </g>
        );
      })}

      {/* consumer zones */}
      {zones.map((z) => {
        const zs = sim.zones[z.id];
        const col = pressureColor(zs.pressure);
        return (
          <g key={z.id} className={`asset zone ${sel(z.id)}`} transform={`translate(${z.x},${z.y})`} onClick={click(z.id)}>
            <title>{`${z.name} DMA\n${fmt(zs.inflow)} m³/h · ${zs.pressure.toFixed(1)} m pressure`}</title>
            <circle r="22" className="node-bg round" />
            <circle r="22" fill="none" stroke={col} strokeWidth="2" strokeDasharray="4 3" />
            <g className="houses">
              <path d="M-12,4 l6,-6 l6,6 v7 h-12z" />
              <path d="M1,2 l5,-5 l5,5 v9 h-10z" />
              <path d="M-6,-9 l4,-4 l4,4 v6 h-8z" />
            </g>
            {labels && (
              <>
                <text y="36" className="node-name">{z.name}</text>
                <text y="49" className="node-val">{fmt(zs.inflow)} m³/h · {zs.pressure.toFixed(0)} m</text>
              </>
            )}
          </g>
        );
      })}
    </svg>
    </div>
  );
}
