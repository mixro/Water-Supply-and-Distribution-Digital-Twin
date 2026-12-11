import { createElement } from 'react';
import { LayoutDashboard, Map as MapIcon, Activity, Zap, TrendingUp, Bell, Info, FlaskConical } from 'lucide-react';
import AssetIcon from './icons/AssetIcon.jsx';

const asset = (name) => {
  const C = () => createElement(AssetIcon, { name, size: 17 });
  C.displayName = `Nav${name}`;
  return C;
};

export const NAV = [
  { section: 'Operations' },
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/network', label: 'Network Twin', icon: MapIcon },
  { to: '/scenarios', label: 'Scenario Lab', icon: FlaskConical, badge: 'scenario' },
  { section: 'Assets' },
  { to: '/plants', label: 'Treatment Plants', icon: asset('plant') },
  { to: '/stations', label: 'Pumping Stations', icon: asset('pump') },
  { to: '/reservoirs', label: 'Reservoirs & Tanks', icon: asset('reservoir') },
  { to: '/pipelines', label: 'Pipeline Network', icon: asset('pipe') },
  { section: 'Analytics' },
  { to: '/monitoring', label: 'Pressure & Flow', icon: Activity },
  { to: '/energy', label: 'Energy & kWh/m³', icon: Zap },
  { to: '/leakage', label: 'Leakage Detection', icon: asset('leak'), badge: 'leaks' },
  { to: '/forecast', label: 'Demand Forecast', icon: TrendingUp },
  { section: 'System' },
  { to: '/alarms', label: 'Alarms & Events', icon: Bell, badge: 'alarms' },
  { to: '/about', label: 'About the Twin', icon: Info },
];

export const TITLES = Object.fromEntries(NAV.filter((n) => n.to).map((n) => [n.to, n.label]));
