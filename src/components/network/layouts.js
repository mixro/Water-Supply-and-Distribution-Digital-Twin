// Where each asset is drawn. The wide layout comes from the network description; the tall one is
// for phones and upright tablets, where the wide drawing would have to shrink until its labels were unreadable.
import { MAP, plants, stations, reservoirs, zones, pipelines, byId } from '../../sim/network.js';

const assets = [...plants, ...stations, ...reservoirs, ...zones];

export const WIDE = {
  id: 'wide',
  ...MAP,
  pos: Object.fromEntries(assets.map((a) => [a.id, [a.x, a.y]])),
  routes: Object.fromEntries(pipelines.map((p) => [p.id, p.path])),
  halo: 1,
};

// one supply line per row, left to right: plant, pumps, tank, district
const pos = {
  'WTP-RC': [46, 92], 'PS-RC': [136, 92], 'R-UNI': [222, 92], 'Z-KIN': [308, 45], 'Z-ILA': [308, 142],
  'WTP-RJ': [46, 239], 'PS-RJ': [136, 239], 'R-KIM': [222, 239], 'Z-UBG': [308, 239],
  'PS-KM': [136, 336], 'R-MBZ': [222, 336], 'Z-MBZ': [308, 336],
  'WTP-MT': [46, 433], 'PS-MT': [136, 433], 'R-MTN': [222, 433], 'Z-TEM': [308, 433],
  'WTP-KB': [46, 530], 'PS-KB': [136, 530], 'R-KGB': [222, 530], 'Z-KGB': [308, 530],
};
// bends that keep a pipe clear of the labels it passes
const bends = {
  'PL-06': [[264, 62]],
  'PL-07': [[264, 122]],
  'PL-12': [[186, 268], [176, 312]],
};

export const TALL = {
  id: 'tall',
  width: 360,
  height: 604,
  pos,
  routes: Object.fromEntries(pipelines.map((p) => [p.id, [pos[p.from], ...(bends[p.id] ?? []), pos[p.to]]])),
  halo: 0.6,
  names: { 'PS-KM': 'Booster', 'Z-ILA': 'Ilala & City' },
};

/** Plants feed their own pumping station over a short link that is not a modelled pipeline. */
export const plantLinks = plants.map((p) => [p.id, byId[p.station].id]);
