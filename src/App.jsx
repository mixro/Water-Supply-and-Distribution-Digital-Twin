import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Overview from './pages/Overview.jsx';
import Placeholder from './pages/Placeholder.jsx';
import NetworkTwin from './pages/NetworkTwin.jsx';
import Energy from './pages/Energy.jsx';
import Plants from './pages/Plants.jsx';
import Stations from './pages/Stations.jsx';
import Reservoirs from './pages/Reservoirs.jsx';
import Pipelines from './pages/Pipelines.jsx';
import Monitoring from './pages/Monitoring.jsx';
import Leakage from './pages/Leakage.jsx';
import Forecast from './pages/Forecast.jsx';
import Alarms from './pages/Alarms.jsx';
import NotFound from './pages/NotFound.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Overview />} />
        <Route path="network" element={<NetworkTwin />} />
        <Route path="plants" element={<Plants />} />
        <Route path="stations" element={<Stations />} />
        <Route path="reservoirs" element={<Reservoirs />} />
        <Route path="pipelines" element={<Pipelines />} />
        <Route path="monitoring" element={<Monitoring />} />
        <Route path="energy" element={<Energy />} />
        <Route path="leakage" element={<Leakage />} />
        <Route path="forecast" element={<Forecast />} />
        <Route path="alarms" element={<Alarms />} />
        <Route path="about" element={<Placeholder title="About" />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
