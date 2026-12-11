import {
  LayoutDashboard, Waypoints, Factory, Fan, Cylinder, Cable, Activity, Zap, Droplets, TrendingUp, Bell, Info,
} from 'lucide-react';

export const NAV = [
  { section: 'Operations' },
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/network', label: 'Network Twin', icon: Waypoints },
  { section: 'Assets' },
  { to: '/plants', label: 'Treatment Plants', icon: Factory },
  { to: '/stations', label: 'Pumping Stations', icon: Fan },
  { to: '/reservoirs', label: 'Reservoirs & Tanks', icon: Cylinder },
  { to: '/pipelines', label: 'Pipeline Network', icon: Cable },
  { section: 'Analytics' },
  { to: '/monitoring', label: 'Pressure & Flow', icon: Activity },
  { to: '/energy', label: 'Energy & kWh/m³', icon: Zap },
  { to: '/leakage', label: 'Leakage Detection', icon: Droplets, badge: 'leaks' },
  { to: '/forecast', label: 'Demand Forecast', icon: TrendingUp },
  { section: 'System' },
  { to: '/alarms', label: 'Alarms & Events', icon: Bell, badge: 'alarms' },
  { to: '/about', label: 'About the Twin', icon: Info },
];

export const TITLES = Object.fromEntries(NAV.filter((n) => n.to).map((n) => [n.to, n.label]));
