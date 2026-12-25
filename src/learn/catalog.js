// Lesson order, titles and the platform page each lesson belongs to.
export const CATALOG = [
  { id: 'water-journey', title: 'The journey of water', page: '/network', pageLabel: 'Network Twin' },
  { id: 'treatment', title: 'Making water safe', page: '/plants', pageLabel: 'Treatment Plants' },
  { id: 'storage', title: 'Why we store water', page: '/reservoirs', pageLabel: 'Reservoirs & Tanks' },
  { id: 'pipes', title: 'Pipes and head loss', page: '/pipelines', pageLabel: 'Pipeline Network' },
  { id: 'pumps', title: 'Pumps and operating points', page: '/stations', pageLabel: 'Pumping Stations' },
  { id: 'pressure', title: 'Pressure at the tap', page: '/monitoring', pageLabel: 'Pressure & Flow' },
  { id: 'energy', title: 'Energy per cubic metre', page: '/energy', pageLabel: 'Energy & kWh/m³' },
  { id: 'leakage', title: 'Leakage and lost water', page: '/leakage', pageLabel: 'Leakage Detection' },
  { id: 'demand', title: 'Demand and forecasting', page: '/forecast', pageLabel: 'Demand Forecast' },
  { id: 'digital-twins', title: 'Thinking with a digital twin', page: '/simulation', pageLabel: 'Simulation Center' },
];

// pages that share a lesson with another page
const ALSO = { '/alarms': 'digital-twins' };

/** The lesson that explains a platform page, with its number, or null. */
export function lessonForPage(path) {
  if (path === '/simulation') return null; // the Simulation Center links its own lessons, and the Overview its first one
  const i = CATALOG.findIndex((l) => l.page === path || l.id === ALSO[path]);
  return i < 0 ? null : { ...CATALOG[i], n: i + 1 };
}
