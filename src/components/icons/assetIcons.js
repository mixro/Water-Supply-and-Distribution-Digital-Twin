// Custom line-icon set for water infrastructure (24 × 24, stroke-based to match the UI icons).
// Kept as SVG strings so the same artwork serves React components and Leaflet map markers.

const wrap = (inner, cls = '') =>
  `<svg class="ai ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

export const ICON_SVG = {
  // treatment works: clarifier basins under a process building, with a droplet
  plant: wrap(
    '<path d="M2.5 20.5h19"/><path d="M4 20.5V11l4-2.5V11l4-2.5V11l4-2.5v12"/><path d="M16 13h4.5v7.5"/><path d="M7 15h2M11.5 15h2"/><path d="M18.2 3.2c1 1.3 1.7 2.2 1.7 3.1a1.7 1.7 0 0 1-3.4 0c0-.9.7-1.8 1.7-3.1z"/>',
  ),
  // centrifugal pump: volute casing, impeller and discharge flange
  pump: wrap(
    '<path d="M12 4.5a7.5 7.5 0 1 0 7.5 7.5V4.5z"/><path d="M19.5 4.5h2.5M19.5 8h2.5"/><g class="ai-spin"><path d="M12 12c-.3-2 .4-3.4 2-4"/><path d="M12 12c2 .1 3.2 1 3.6 2.6"/><path d="M12 12c-1.4 1.5-3 1.8-4.4 1"/><circle cx="12" cy="12" r="1.2"/></g><path d="M5 21.5h14"/>',
  ),
  // service reservoir: cylindrical tank with level line
  reservoir: wrap(
    '<ellipse cx="12" cy="5" rx="8" ry="2.5"/><path d="M4 5v13.5c0 1.4 3.6 2.5 8 2.5s8-1.1 8-2.5V5"/><path d="M4 12.5c0 1.4 3.6 2.5 8 2.5s8-1.1 8-2.5" stroke-dasharray="2 2"/>',
  ),
  // district metered area: buildings with a meter
  zone: wrap(
    '<path d="M2.5 21h19"/><path d="M4.5 21V9l5-3v15"/><path d="M9.5 21V11h8v10"/><path d="M12 14h3M12 17h3M7 10.5v.01M7 13.5v.01M7 16.5v.01"/><circle cx="19.5" cy="5.5" r="2.5"/><path d="M19.5 5.5l1-1"/>',
  ),
  // pipeline: two flanged pipe spools and a gate valve
  pipe: wrap('<path d="M2 9.5h4v5H2zM18 9.5h4v5h-4z"/><path d="M6 12h12"/><path d="M10 9l4 6M14 9l-4 6"/><path d="M12 9V5.5M9.5 5.5h5"/>'),
  // borehole / wellfield
  borehole: wrap('<path d="M12 3v13"/><path d="M8.5 6.5h7"/><path d="M5 21l7-5 7 5"/><path d="M3 21h18"/><path d="M10 10.5h4v3h-4z"/>'),
  // leak: droplet with spray lines
  leak: wrap(
    '<path d="M12 4c2.6 3.4 4.3 5.7 4.3 7.9a4.3 4.3 0 0 1-8.6 0C7.7 9.7 9.4 7.4 12 4z"/><path d="M4 7l2 1.2M3.5 12H6M4 17l2-1.2M20 7l-2 1.2M20.5 12H18M20 17l-2-1.2"/>',
  ),
  // pressure / flow sensor
  sensor: wrap('<path d="M4.5 18a8.5 8.5 0 1 1 15 0"/><path d="M12 14l4-5"/><circle cx="12" cy="14" r="1.3"/><path d="M8 21h8"/>'),
  // energy / power meter
  energy: wrap('<path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z"/>'),
};

export function iconForAsset(id, kind) {
  if (id.startsWith('WTP')) return id === 'WTP-KB' ? 'borehole' : 'plant';
  if (id.startsWith('PS')) return 'pump';
  if (id.startsWith('R-')) return 'reservoir';
  if (id.startsWith('Z-')) return 'zone';
  if (id.startsWith('PL')) return 'pipe';
  return kind ?? 'sensor';
}
