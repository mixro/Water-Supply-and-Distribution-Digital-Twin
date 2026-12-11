// Static description of the simulated water supply network.
//
// The layout is inspired by the geography of a large coastal city fed from an inland
// river (treatment works inland to the west, the ocean to the east). Every number here is
// illustrative: capacities, elevations and pipe sizes are plausible engineering values,
// not official data of any utility.
//
// Map coordinates are in a 1000 × 650 schematic canvas.

import { headloss } from './hydraulics.js';

export const MAP = { width: 1000, height: 650 };

export const plants = [
  {
    id: 'WTP-RC',
    name: 'Ruvu Chini WTP',
    short: 'Ruvu Chini',
    type: 'Conventional (coag–floc–sed–filtration)',
    capacityM3d: 270000,
    commissioned: 1976,
    elevation: 12,
    processKwhPerM3: 0.05,
    intakeKwhPerM3: 0.09,
    station: 'PS-RC',
    source: 'Ruvu River (lower intake)',
    x: 70,
    y: 120,
  },
  {
    id: 'WTP-RJ',
    name: 'Ruvu Juu WTP',
    short: 'Ruvu Juu',
    type: 'Conventional (coag–floc–sed–filtration)',
    capacityM3d: 196000,
    commissioned: 1959,
    elevation: 55,
    processKwhPerM3: 0.055,
    intakeKwhPerM3: 0.08,
    station: 'PS-RJ',
    source: 'Ruvu River (upper intake)',
    x: 70,
    y: 400,
  },
  {
    id: 'WTP-MT',
    name: 'Mtoni WTP',
    short: 'Mtoni',
    type: 'Package plant (rapid gravity filters)',
    capacityM3d: 24000,
    commissioned: 1949,
    elevation: 10,
    processKwhPerM3: 0.07,
    intakeKwhPerM3: 0.06,
    station: 'PS-MT',
    source: 'Kizinga River',
    x: 660,
    y: 560,
  },
  {
    id: 'WTP-KB',
    name: 'Kimbiji Wellfield',
    short: 'Kimbiji',
    type: 'Groundwater (aeration + chlorination)',
    capacityM3d: 32000,
    commissioned: 2019,
    elevation: 20,
    processKwhPerM3: 0.03,
    intakeKwhPerM3: 0.0, // borehole lift is counted in the station itself
    station: 'PS-KB',
    source: 'Deep aquifer boreholes',
    x: 600,
    y: 625,
  },
];

// Pumping stations. Pump curves are derived from each station's design duty point
// (see calibrate()), so every station starts near its best efficiency point.
export const stations = [
  {
    id: 'PS-RC',
    name: 'Ruvu Chini High-Lift PS',
    short: 'RC High-Lift',
    kind: 'High-lift',
    plant: 'WTP-RC',
    from: 'WTP-RC',
    to: 'R-UNI',
    pipeline: 'PL-01',
    elevation: 12,
    pumpCount: 5,
    dutyPumps: 4,
    designQ: 11000,
    etaMax: 0.84,
    motorKw: 1600,
    vsd: false,
    x: 150,
    y: 120,
  },
  {
    id: 'PS-RJ',
    name: 'Ruvu Juu High-Lift PS',
    short: 'RJ High-Lift',
    kind: 'High-lift',
    plant: 'WTP-RJ',
    from: 'WTP-RJ',
    to: 'R-KIM',
    pipeline: 'PL-02',
    elevation: 55,
    pumpCount: 4,
    dutyPumps: 3,
    designQ: 7600,
    etaMax: 0.82,
    motorKw: 1400,
    vsd: false,
    x: 150,
    y: 400,
  },
  {
    id: 'PS-KM',
    name: 'Kimara Booster PS',
    short: 'Kimara Booster',
    kind: 'Booster',
    from: 'R-KIM',
    to: 'R-MBZ',
    pipeline: 'PL-03',
    elevation: 130,
    pumpCount: 3,
    dutyPumps: 2,
    designQ: 1700,
    etaMax: 0.78,
    motorKw: 250,
    vsd: true,
    x: 470,
    y: 320,
  },
  {
    id: 'PS-MT',
    name: 'Mtoni Clear-Water PS',
    short: 'Mtoni PS',
    kind: 'High-lift',
    plant: 'WTP-MT',
    from: 'WTP-MT',
    to: 'R-MTN',
    pipeline: 'PL-04',
    elevation: 10,
    pumpCount: 2,
    dutyPumps: 1,
    designQ: 1000,
    etaMax: 0.74,
    motorKw: 160,
    vsd: false,
    x: 720,
    y: 560,
  },
  {
    id: 'PS-KB',
    name: 'Kimbiji Wellfield PS',
    short: 'Kimbiji PS',
    kind: 'Borehole',
    plant: 'WTP-KB',
    from: 'WTP-KB',
    to: 'R-KGB',
    pipeline: 'PL-05',
    elevation: 20,
    pumpCount: 4,
    dutyPumps: 3,
    designQ: 1300,
    etaMax: 0.72,
    motorKw: 200,
    vsd: true,
    boreholeLift: 70, // average dynamic water level below ground, m
    x: 680,
    y: 625,
  },
];

export const reservoirs = [
  {
    id: 'R-UNI',
    name: 'Chuo Kikuu Reservoirs',
    short: 'Chuo Kikuu',
    capacity: 60000,
    maxLevel: 6,
    elevation: 95,
    initialLevel: 0.68,
    construction: 'Reinforced concrete, 2 cells',
    x: 560,
    y: 250,
  },
  {
    id: 'R-KIM',
    name: 'Kimara Reservoir',
    short: 'Kimara',
    capacity: 40000,
    maxLevel: 5,
    elevation: 130,
    initialLevel: 0.62,
    construction: 'Reinforced concrete, 2 cells',
    x: 410,
    y: 400,
  },
  {
    id: 'R-MBZ',
    name: 'Mbezi Elevated Tank',
    short: 'Mbezi',
    capacity: 10000,
    maxLevel: 5,
    elevation: 175,
    initialLevel: 0.7,
    construction: 'Steel, ground-level on hill',
    x: 520,
    y: 120,
  },
  {
    id: 'R-MTN',
    name: 'Mtoni Service Tank',
    short: 'Mtoni Tank',
    capacity: 6000,
    maxLevel: 4,
    elevation: 55,
    initialLevel: 0.6,
    construction: 'Reinforced concrete',
    x: 800,
    y: 500,
  },
  {
    id: 'R-KGB',
    name: 'Kigamboni Tank',
    short: 'Kigamboni',
    capacity: 8000,
    maxLevel: 4,
    elevation: 50,
    initialLevel: 0.65,
    construction: 'Steel, sectional',
    x: 860,
    y: 610,
  },
];

// District Metered Areas (DMAs): consumer zones with an inlet flow meter and a
// critical-point pressure logger.
export const zones = [
  {
    id: 'Z-KIN',
    name: 'Kinondoni',
    reservoir: 'R-UNI',
    pipeline: 'PL-06',
    population: 820000,
    connections: 96000,
    baseDemand: 4300, // average m³/h consumption
    backgroundLeak: 0.2, // fraction of consumption lost at reference pressure
    elevation: 40,
    x: 735,
    y: 200,
  },
  {
    id: 'Z-ILA',
    name: 'Ilala & City Centre',
    reservoir: 'R-UNI',
    pipeline: 'PL-07',
    population: 760000,
    connections: 88000,
    baseDemand: 4100,
    backgroundLeak: 0.24,
    elevation: 30,
    x: 800,
    y: 360,
  },
  {
    id: 'Z-UBG',
    name: 'Ubungo',
    reservoir: 'R-KIM',
    pipeline: 'PL-08',
    population: 640000,
    connections: 71000,
    baseDemand: 3900,
    backgroundLeak: 0.18,
    elevation: 75,
    x: 560,
    y: 470,
  },
  {
    id: 'Z-MBZ',
    name: 'Mbezi & Tegeta',
    reservoir: 'R-MBZ',
    pipeline: 'PL-09',
    population: 310000,
    connections: 39000,
    baseDemand: 1150,
    backgroundLeak: 0.15,
    elevation: 120,
    x: 720,
    y: 80,
  },
  {
    id: 'Z-TEM',
    name: 'Temeke',
    reservoir: 'R-MTN',
    pipeline: 'PL-10',
    population: 260000,
    connections: 27000,
    baseDemand: 640,
    backgroundLeak: 0.26,
    elevation: 12,
    x: 900,
    y: 455,
  },
  {
    id: 'Z-KGB',
    name: 'Kigamboni',
    reservoir: 'R-KGB',
    pipeline: 'PL-11',
    population: 190000,
    connections: 21000,
    baseDemand: 860,
    backgroundLeak: 0.16,
    elevation: 8,
    x: 945,
    y: 580,
  },
];

// Pipelines. `path` holds the schematic route (start and end snap to the connected assets).
export const pipelines = [
  { id: 'PL-01', name: 'Ruvu Chini Trunk Main', role: 'Transmission', from: 'PS-RC', to: 'R-UNI', diameter: 1800, length: 56, material: 'Steel (cement-lined)', year: 2016, C: 125, path: [[150, 120], [300, 150], [430, 200], [560, 250]] },
  { id: 'PL-02', name: 'Ruvu Juu Transmission Main', role: 'Transmission', from: 'PS-RJ', to: 'R-KIM', diameter: 1400, length: 60, material: 'Ductile iron', year: 2015, C: 120, path: [[150, 400], [260, 420], [340, 395], [410, 400]] },
  { id: 'PL-03', name: 'Kimara–Mbezi Rising Main', role: 'Rising main', from: 'PS-KM', to: 'R-MBZ', diameter: 700, length: 12, material: 'Ductile iron', year: 2012, C: 115, path: [[470, 320], [480, 230], [520, 120]] },
  { id: 'PL-04', name: 'Mtoni Rising Main', role: 'Rising main', from: 'PS-MT', to: 'R-MTN', diameter: 500, length: 4, material: 'Cast iron', year: 1975, C: 95, path: [[720, 560], [770, 530], [800, 500]] },
  { id: 'PL-05', name: 'Kimbiji–Kigamboni Main', role: 'Transmission', from: 'PS-KB', to: 'R-KGB', diameter: 600, length: 14, material: 'HDPE PE100', year: 2020, C: 140, path: [[680, 625], [780, 630], [860, 610]] },
  { id: 'PL-06', name: 'Kinondoni Feeder', role: 'Distribution', from: 'R-UNI', to: 'Z-KIN', diameter: 1000, length: 8, material: 'Ductile iron', year: 2008, C: 115, path: [[560, 250], [650, 215], [735, 200]] },
  { id: 'PL-07', name: 'Ilala–City Feeder', role: 'Distribution', from: 'R-UNI', to: 'Z-ILA', diameter: 1200, length: 12, material: 'Steel', year: 1998, C: 105, path: [[560, 250], [680, 300], [800, 360]] },
  { id: 'PL-08', name: 'Ubungo Feeder', role: 'Distribution', from: 'R-KIM', to: 'Z-UBG', diameter: 1000, length: 9, material: 'Ductile iron', year: 2010, C: 115, path: [[410, 400], [480, 450], [560, 470]] },
  { id: 'PL-09', name: 'Mbezi–Tegeta Feeder', role: 'Distribution', from: 'R-MBZ', to: 'Z-MBZ', diameter: 600, length: 10, material: 'uPVC', year: 2014, C: 135, path: [[520, 120], [620, 85], [720, 80]] },
  { id: 'PL-10', name: 'Temeke Feeder', role: 'Distribution', from: 'R-MTN', to: 'Z-TEM', diameter: 500, length: 6, material: 'Asbestos cement', year: 1972, C: 100, path: [[800, 500], [850, 470], [900, 455]] },
  { id: 'PL-11', name: 'Kigamboni Feeder', role: 'Distribution', from: 'R-KGB', to: 'Z-KGB', diameter: 600, length: 7, material: 'HDPE PE100', year: 2020, C: 140, path: [[860, 610], [905, 600], [945, 580]] },
  { id: 'PL-12', name: 'Kimara Booster Suction', role: 'Suction', from: 'R-KIM', to: 'PS-KM', diameter: 800, length: 0.6, material: 'Steel', year: 2012, C: 120, path: [[410, 400], [440, 360], [470, 320]] },
];

/** Diurnal demand multipliers by hour (mean = 1), typical double-peaked urban profile. */
export const DIURNAL = [
  0.52, 0.46, 0.43, 0.44, 0.55, 0.86, 1.32, 1.52, 1.42, 1.22, 1.1, 1.06,
  1.08, 1.02, 0.98, 0.98, 1.06, 1.24, 1.4, 1.36, 1.18, 0.96, 0.76, 0.6,
];

/** Illustrative time-of-use electricity tariff (TZS per kWh). Assumed values, not an official tariff. */
export const TARIFF = {
  currency: 'TZS',
  bands: [
    { name: 'Off-peak', from: 0, to: 6, rate: 165 },
    { name: 'Standard', from: 6, to: 18, rate: 245 },
    { name: 'Peak', from: 18, to: 22, rate: 360 },
    { name: 'Off-peak', from: 22, to: 24, rate: 165 },
  ],
  demandChargeNote: 'Demand charges excluded for simplicity.',
};

export function tariffAt(hour) {
  return TARIFF.bands.find((b) => hour >= b.from && hour < b.to) ?? TARIFF.bands[0];
}

export const byId = Object.fromEntries(
  [...plants, ...stations, ...reservoirs, ...zones, ...pipelines].map((a) => [a.id, a]),
);

export function reservoirArea(r) {
  return r.capacity / r.maxLevel;
}

/**
 * Derive each station's pump curve from its design duty point:
 * at design flow the pumps deliver the static head (reservoir at 70 %) plus friction,
 * and the shut-off head is 30 % above that. BEP is placed at the design flow per pump.
 */
export function calibrate() {
  for (const s of stations) {
    const pipe = byId[s.pipeline];
    const dest = byId[s.to];
    const suctionLevel = s.from.startsWith('R-') ? byId[s.from].elevation + 0.6 * byId[s.from].maxLevel : s.elevation;
    const lift = s.boreholeLift ?? 0;
    const Hs = dest.elevation + 0.7 * dest.maxLevel - suctionLevel + lift;
    const Hd = Hs + headloss(s.designQ, pipe.diameter, pipe.length, pipe.C);
    const qPer = s.designQ / s.dutyPumps;
    s.H0 = Hd * 1.3;
    s.a = (0.3 * Hd) / (qPer * qPer);
    s.bepQ = qPer;
    s.designHead = Hd;
  }
}
calibrate();
