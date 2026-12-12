// Generates the Overview background: an original top-down illustration of a water treatment works,
// storage reservoirs and the transmission mains running into the city. Run: node scripts/gen-overview-art.mjs
import { writeFileSync } from 'node:fs';

const W = 1600, H = 720;
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const PAL = {
  dark: { land: '#0a1828', land2: '#0c1d31', green: '#0d2427', water: '#0c3554', waterHi: '#16557f', conc: '#132a44', edge: '#2a4a70', inner: '#0f3a5a', pipe: '#22d3ee', pipeOp: 0.55, road: '#10233a', roadLine: '#1b3655', city: '#11243a', cityEdge: '#1a3350', contour: 'rgba(120,170,220,0.07)', roof: '#1a3554', label: 'rgba(160,200,240,0.18)' },
  light: { land: '#e9f0f6', land2: '#e2eaf2', green: '#d6e9df', water: '#bcdcf1', waterHi: '#93c8ea', conc: '#f8fbfd', edge: '#aebfd3', inner: '#cfe6f5', pipe: '#0891b2', pipeOp: 0.6, road: '#dbe5ee', roadLine: '#f6f9fc', city: '#dde6ef', cityEdge: '#c6d4e2', contour: 'rgba(60,100,140,0.09)', roof: '#cfdbe8', label: 'rgba(40,80,120,0.22)' },
};

function scene(c) {
  seed = 7;
  const o = [];
  o.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">`);
  o.push(`<defs>
    <pattern id="grain" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="0.6" fill="${c.contour}"/></pattern>
    <linearGradient id="river" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.waterHi}"/><stop offset="1" stop-color="${c.water}"/></linearGradient>
    <radialGradient id="clar" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stop-color="${c.waterHi}"/><stop offset="1" stop-color="${c.water}"/></radialGradient>
  </defs>`);
  o.push(`<rect width="${W}" height="${H}" fill="${c.land}"/>`);
  // topographic contours
  for (let i = 0; i < 14; i++) {
    const y = 40 + i * 52;
    o.push(`<path d="M-20 ${y} C 300 ${y - 40 + i * 3}, 520 ${y + 50}, 820 ${y + 8} S 1300 ${y - 46}, 1640 ${y + 14}" fill="none" stroke="${c.contour}" stroke-width="1.2"/>`);
  }
  o.push(`<rect width="${W}" height="${H}" fill="url(#grain)"/>`);
  // green belts
  o.push(`<path d="M0 0 H260 C230 160 300 260 250 420 C220 540 280 640 240 720 H0 Z" fill="${c.green}" opacity="0.8"/>`);
  // river with intake
  o.push(`<path d="M120 -10 C 60 120, 170 220, 110 340 C 60 450, 150 560, 90 730" fill="none" stroke="url(#river)" stroke-width="46" stroke-linecap="round"/>`);
  o.push(`<path d="M120 -10 C 60 120, 170 220, 110 340 C 60 450, 150 560, 90 730" fill="none" stroke="${c.waterHi}" stroke-width="2" opacity="0.5" stroke-dasharray="2 10"/>`);
  o.push(`<rect x="132" y="300" width="40" height="26" rx="3" fill="${c.conc}" stroke="${c.edge}"/>`);
  // roads
  const road = (d, w = 16) => o.push(`<path d="${d}" fill="none" stroke="${c.road}" stroke-width="${w}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${c.roadLine}" stroke-width="1" stroke-dasharray="10 12"/>`);
  road('M240 640 C 520 620, 760 660, 1600 600', 18);
  road('M300 90 C 600 110, 900 60, 1600 130', 14);
  road('M980 0 C 1000 220, 960 420, 1010 720', 14);
  // treatment works site boundary
  o.push(`<rect x="290" y="170" width="560" height="400" rx="14" fill="${c.land2}" stroke="${c.edge}" stroke-dasharray="6 6" opacity="0.95"/>`);
  // raw water main from intake
  o.push(`<path d="M172 313 H330" stroke="${c.pipe}" stroke-opacity="${c.pipeOp}" stroke-width="6" fill="none" stroke-linecap="round"/>`);
  // flocculation basins (serpentine)
  for (let k = 0; k < 2; k++) {
    const x = 330, y = 210 + k * 92;
    o.push(`<rect x="${x}" y="${y}" width="120" height="76" rx="4" fill="${c.water}" stroke="${c.edge}" stroke-width="2"/>`);
    for (let j = 1; j < 6; j++) o.push(`<line x1="${x + j * 20}" y1="${y + (j % 2 ? 0 : 14)}" x2="${x + j * 20}" y2="${y + (j % 2 ? 62 : 76)}" stroke="${c.edge}" stroke-width="2"/>`);
  }
  // circular clarifiers
  const clar = (cx, cy, r) => {
    o.push(`<circle cx="${cx}" cy="${cy}" r="${r + 6}" fill="${c.conc}" stroke="${c.edge}" stroke-width="2"/>`);
    o.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#clar)"/>`);
    o.push(`<circle cx="${cx}" cy="${cy}" r="${r * 0.82}" fill="none" stroke="${c.waterHi}" stroke-width="1" opacity="0.7"/>`);
    o.push(`<circle cx="${cx}" cy="${cy}" r="${r * 0.6}" fill="none" stroke="${c.waterHi}" stroke-width="1" opacity="0.45"/>`);
    o.push(`<line x1="${cx - r}" y1="${cy}" x2="${cx + r}" y2="${cy}" stroke="${c.edge}" stroke-width="4"/>`);
    o.push(`<circle cx="${cx}" cy="${cy}" r="${r * 0.16}" fill="${c.conc}" stroke="${c.edge}" stroke-width="2"/>`);
  };
  clar(530, 250, 58);
  clar(530, 400, 58);
  clar(400, 500, 44);
  // filter beds grid
  for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) {
    const x = 625 + k * 48, y = 200 + r * 76;
    o.push(`<rect x="${x}" y="${y}" width="42" height="68" rx="3" fill="${c.inner}" stroke="${c.edge}" stroke-width="2"/>`);
    o.push(`<line x1="${x + 21}" y1="${y + 4}" x2="${x + 21}" y2="${y + 64}" stroke="${c.edge}" stroke-width="1.5"/>`);
  }
  // filter gallery building
  o.push(`<rect x="625" y="356" width="186" height="34" rx="3" fill="${c.roof}" stroke="${c.edge}" stroke-width="2"/>`);
  for (let k = 0; k < 9; k++) o.push(`<line x1="${633 + k * 20}" y1="358" x2="${633 + k * 20}" y2="388" stroke="${c.edge}" stroke-width="1"/>`);
  // chlorine contact tank
  o.push(`<rect x="625" y="420" width="130" height="64" rx="4" fill="${c.water}" stroke="${c.edge}" stroke-width="2"/>`);
  for (let j = 1; j < 5; j++) o.push(`<line x1="${625 + j * 26}" y1="${420 + (j % 2 ? 0 : 14)}" x2="${625 + j * 26}" y2="${420 + (j % 2 ? 50 : 64)}" stroke="${c.edge}" stroke-width="2"/>`);
  // chemical house + high-lift pump station
  o.push(`<rect x="470" y="490" width="90" height="50" rx="3" fill="${c.roof}" stroke="${c.edge}" stroke-width="2"/>`);
  o.push(`<rect x="770" y="430" width="62" height="96" rx="3" fill="${c.roof}" stroke="${c.edge}" stroke-width="2"/>`);
  for (let k = 0; k < 4; k++) o.push(`<circle cx="801" cy="${448 + k * 20}" r="6" fill="none" stroke="${c.pipe}" stroke-opacity="${c.pipeOp}" stroke-width="2"/>`);
  // internal pipework
  o.push(`<path d="M450 248 H472 M450 340 H472 M588 250 H625 M588 400 H610 V290 H625 M755 452 H770" stroke="${c.pipe}" stroke-opacity="${c.pipeOp}" stroke-width="4" fill="none"/>`);
  // transmission mains to reservoirs and city
  const main = (d, w) => o.push(`<path d="${d}" stroke="${c.edge}" stroke-width="${w + 4}" fill="none" stroke-linecap="round" opacity="0.6"/><path d="${d}" stroke="${c.pipe}" stroke-opacity="${c.pipeOp}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`);
  main('M832 478 C 920 470, 980 420, 1080 390', 8);
  main('M832 500 C 950 540, 1040 560, 1150 540', 6);
  // reservoirs on the hill
  const tank = (cx, cy, r) => {
    o.push(`<circle cx="${cx}" cy="${cy}" r="${r + 5}" fill="${c.land2}" stroke="${c.edge}" stroke-width="1.5"/>`);
    o.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c.roof}" stroke="${c.edge}" stroke-width="2"/>`);
    for (let a = 0; a < 12; a++) { const t = (a / 12) * Math.PI * 2; o.push(`<line x1="${cx}" y1="${cy}" x2="${(cx + Math.cos(t) * r).toFixed(1)}" y2="${(cy + Math.sin(t) * r).toFixed(1)}" stroke="${c.edge}" stroke-width="1" opacity="0.7"/>`); }
    o.push(`<circle cx="${cx}" cy="${cy}" r="${r * 0.18}" fill="${c.conc}" stroke="${c.edge}"/>`);
  };
  tank(1120, 370, 48);
  tank(1205, 330, 36);
  o.push(`<rect x="1150" y="520" width="110" height="60" rx="4" fill="${c.roof}" stroke="${c.edge}" stroke-width="2"/>`);
  // distribution grid into the city
  main('M1168 370 C 1260 380, 1300 300, 1400 260', 5);
  main('M1260 550 C 1340 560, 1400 500, 1500 470', 5);
  main('M1205 366 C 1260 440, 1330 420, 1440 400', 4);
  // city blocks
  for (let gx = 0; gx < 13; gx++) for (let gy = 0; gy < 15; gy++) {
    const x = 1300 + gx * 24 + (gy % 2) * 6, y = 160 + gy * 30;
    if (rnd() < 0.3) continue;
    const fade = Math.min(1, (x - 1290) / 140);
    o.push(`<rect x="${x}" y="${y}" width="${14 + rnd() * 6}" height="${16 + rnd() * 8}" rx="2" fill="${c.city}" stroke="${c.cityEdge}" opacity="${fade.toFixed(2)}"/>`);
  }
  // survey ticks
  for (let i = 0; i < 10; i++) o.push(`<text x="${180 + i * 150}" y="${H - 12}" font-family="monospace" font-size="10" fill="${c.label}">${(39.0 + i * 0.03).toFixed(2)}°E</text>`);
  o.push('</svg>');
  return o.join('\n');
}

for (const [name, c] of Object.entries(PAL)) {
  writeFileSync(new URL(`../public/images/overview-works-${name}.svg`, import.meta.url), scene(c));
}
console.log('written');
