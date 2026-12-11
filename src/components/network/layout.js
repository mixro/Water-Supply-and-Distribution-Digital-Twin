// Screen-space decluttering for the geographic map.
// 1. Markers closer than their own size are fanned out around their common centre so none
//    hides another (positions on the ground are unchanged; only the icon is nudged).
// 2. Labels are placed greedily (bottom, top, right, left) in priority order and skipped when
//    every slot would overlap a marker or an earlier label. Hidden labels still show on hover.
import L from 'leaflet';
import { plants, stations, reservoirs, zones } from '../../sim/network.js';
import { GEO } from '../../sim/geo.js';

const PRIORITY = [...plants.map((a) => a.id), ...zones.map((a) => a.id), ...reservoirs.map((a) => a.id), ...stations.map((a) => a.id)];

function labelSize(id) {
  const a = { ...Object.fromEntries([...plants, ...stations, ...reservoirs, ...zones].map((x) => [x.id, x])) }[id];
  const name = id.startsWith('Z-') ? a.name : a.short;
  const valueChars = id.startsWith('Z-') ? 20 : id.startsWith('PS') ? 15 : 11;
  return { w: Math.max(name.length * 6.8, valueChars * 6.4) + 16, h: 36 };
}

const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export function computeLayout(zoom, size, minLabelZoom) {
  const pts = PRIORITY.map((id) => {
    const p = L.CRS.EPSG3857.latLngToPoint(L.latLng(GEO[id]), zoom);
    return { id, x: p.x, y: p.y };
  });
  // group markers that would overlap
  const gap = size + 6;
  const parent = pts.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < pts.length; i++)
    for (let j = i + 1; j < pts.length; j++)
      if (Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y) < gap) parent[find(i)] = find(j);
  const groups = {};
  pts.forEach((p, i) => (groups[find(i)] ??= []).push(p));
  const delta = {};
  const placed = {};
  for (const g of Object.values(groups)) {
    if (g.length === 1) {
      delta[g[0].id] = [0, 0];
      placed[g[0].id] = { x: g[0].x, y: g[0].y };
      continue;
    }
    const cx = g.reduce((a, p) => a + p.x, 0) / g.length;
    const cy = g.reduce((a, p) => a + p.y, 0) / g.length;
    const r = g.length === 2 ? gap / 2 : gap / (2 * Math.sin(Math.PI / g.length));
    // keep the members' natural angular order so the fan resembles the real arrangement
    const ordered = [...g].sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
    const start = Math.atan2(ordered[0].y - cy, ordered[0].x - cx);
    ordered.forEach((p, k) => {
      const ang = start + (k * 2 * Math.PI) / g.length;
      const nx = cx + r * Math.cos(ang);
      const ny = cy + r * Math.sin(ang);
      delta[p.id] = [Math.round(nx - p.x), Math.round(ny - p.y)];
      placed[p.id] = { x: nx, y: ny };
    });
  }
  // label placement
  const half = size / 2;
  const blocked = Object.values(placed).map((p) => ({ x: p.x - half, y: p.y - half, w: size, h: size }));
  const labels = {};
  for (const id of PRIORITY) {
    if (zoom < minLabelZoom(id)) continue;
    const { w, h } = labelSize(id);
    const p = placed[id];
    const [dx, dy] = delta[id];
    const slots = [
      { dir: 'bottom', box: { x: p.x - w / 2, y: p.y + half + 4, w, h }, off: [dx, dy + half + 2] },
      { dir: 'top', box: { x: p.x - w / 2, y: p.y - half - 4 - h, w, h }, off: [dx, dy - half - 2] },
      { dir: 'right', box: { x: p.x + half + 4, y: p.y - h / 2, w, h }, off: [dx + half + 2, dy] },
      { dir: 'left', box: { x: p.x - half - 4 - w, y: p.y - h / 2, w, h }, off: [dx - half - 2, dy] },
    ];
    const slot = slots.find((s) => !blocked.some((b) => overlap(s.box, b)));
    if (slot) {
      labels[id] = { dir: slot.dir, offset: slot.off };
      blocked.push(slot.box);
    }
  }
  return { delta, labels };
}
