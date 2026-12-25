import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Overview from './pages/Overview.jsx';

const NetworkTwin = lazy(() => import('./pages/NetworkTwin.jsx'));
const SimulationCenter = lazy(() => import('./pages/SimulationCenter.jsx'));
const Learn = lazy(() => import('./pages/Learn.jsx'));
const Lesson = lazy(() => import('./pages/Lesson.jsx'));
const Energy = lazy(() => import('./pages/Energy.jsx'));
const Plants = lazy(() => import('./pages/Plants.jsx'));
const Stations = lazy(() => import('./pages/Stations.jsx'));
const Reservoirs = lazy(() => import('./pages/Reservoirs.jsx'));
const Pipelines = lazy(() => import('./pages/Pipelines.jsx'));
const Monitoring = lazy(() => import('./pages/Monitoring.jsx'));
const Leakage = lazy(() => import('./pages/Leakage.jsx'));
const Forecast = lazy(() => import('./pages/Forecast.jsx'));
const Alarms = lazy(() => import('./pages/Alarms.jsx'));
const About = lazy(() => import('./pages/About.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));

const page = (C) => (
  <Suspense fallback={<div className="skeleton-page"><div className="sk sk-title" /><div className="sk-row"><div className="sk" /><div className="sk" /><div className="sk" /></div><div className="sk sk-big" /></div>}>
    <C />
  </Suspense>
);

/** The Simulation Center used to live at /scenarios; keep old links and installed-app shortcuts working. */
function OldScenarioLink() {
  const { search } = useLocation();
  return <Navigate to={`/simulation${search}`} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Overview />} />
        <Route path="network" element={page(NetworkTwin)} />
        <Route path="learn" element={page(Learn)} />
        <Route path="learn/:lessonId" element={page(Lesson)} />
        <Route path="simulation" element={page(SimulationCenter)} />
        <Route path="scenarios" element={<OldScenarioLink />} />
        <Route path="plants" element={page(Plants)} />
        <Route path="stations" element={page(Stations)} />
        <Route path="reservoirs" element={page(Reservoirs)} />
        <Route path="pipelines" element={page(Pipelines)} />
        <Route path="monitoring" element={page(Monitoring)} />
        <Route path="energy" element={page(Energy)} />
        <Route path="leakage" element={page(Leakage)} />
        <Route path="forecast" element={page(Forecast)} />
        <Route path="alarms" element={page(Alarms)} />
        <Route path="about" element={page(About)} />
        <Route path="*" element={page(NotFound)} />
      </Route>
    </Routes>
  );
}
