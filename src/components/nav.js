import { createElement } from 'react';
import { LayoutDashboard, Map as MapIcon, Activity, Zap, TrendingUp, Bell, Info, FlaskConical, GraduationCap } from 'lucide-react';
import AssetIcon from './icons/AssetIcon.jsx';

const asset = (name) => {
  const C = () => createElement(AssetIcon, { name, size: 17 });
  C.displayName = `Nav${name}`;
  return C;
};

export const NAV = [
  { section: 'Operations' },
  { to: '/', short: 'Overview', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/network', short: 'Network', label: 'Network Twin', icon: MapIcon },
  { section: 'Learn' },
  { to: '/learn', short: 'Learn', label: 'Learning Center', icon: GraduationCap },
  { to: '/simulation', short: 'Simulate', label: 'Simulation Center', icon: FlaskConical, badge: 'scenario' },
  { section: 'Assets' },
  { to: '/plants', short: 'Plants', label: 'Treatment Plants', icon: asset('plant') },
  { to: '/stations', short: 'Pumps', label: 'Pumping Stations', icon: asset('pump') },
  { to: '/reservoirs', short: 'Storage', label: 'Reservoirs & Tanks', icon: asset('reservoir') },
  { to: '/pipelines', short: 'Pipelines', label: 'Pipeline Network', icon: asset('pipe') },
  { section: 'Analytics' },
  { to: '/monitoring', short: 'Pressure', label: 'Pressure & Flow', icon: Activity },
  { to: '/energy', short: 'Energy', label: 'Energy & kWh/m³', icon: Zap },
  { to: '/leakage', short: 'Leakage', label: 'Leakage Detection', icon: asset('leak'), badge: 'leaks' },
  { to: '/forecast', short: 'Forecast', label: 'Demand Forecast', icon: TrendingUp },
  { section: 'System' },
  { to: '/alarms', short: 'Alarms', label: 'Alarms & Events', icon: Bell, badge: 'alarms' },
  { to: '/about', short: 'About', label: 'About the Twin', icon: Info },
];

export const TITLES = Object.fromEntries(NAV.filter((n) => n.to).map((n) => [n.to, n.label]));
