import { Card, PageIntro } from '../components/ui.jsx';
import { plants, stations, reservoirs, zones, pipelines } from '../sim/network.js';
import { Info, Cpu } from 'lucide-react';
import { f0 } from '../utils/format.js';

const Eq = ({ children }) => <div className="disclaimer mono" style={{ fontSize: 12.5, margin: '6px 0 10px' }}>{children}</div>;

export default function About() {
  const km = pipelines.reduce((a, p) => a + p.length, 0);
  const pop = zones.reduce((a, z) => a + z.population, 0);
  return (
    <>
      <PageIntro title="About the twin" icon={Info}>
        AquaTwin is a demonstration digital twin of an urban water supply and distribution system. It couples a
        time-stepped hydraulic and operational simulation with the dashboards an operations centre would use.
      </PageIntro>

      <div className="disclaimer" style={{ borderColor: 'rgba(251,179,21,0.45)', color: 'var(--warn-text)' }}>
        All data on this site is simulated. The network layout is inspired by the geography of a coastal East African city
        supplied from an inland river, but capacities, assets, tariffs and readings are illustrative. This is not an
        official system of, or endorsed by, any water utility.
      </div>

      <div className="grid g4">
        {[
          ['Treatment works', plants.length],
          ['Pumping stations', stations.length],
          ['Reservoirs & tanks', reservoirs.length],
          ['Modelled mains', `${f0(km)} km`],
          ['District metered areas', zones.length],
          ['Population served', `${(pop / 1e6).toFixed(1)} M`],
          ['Simulation step', '1 min'],
          ['SCADA history', '48 h @ 5 min'],
        ].map(([k, v]) => (
          <div key={k} className="card kpi">
            <div className="label">{k}</div>
            <div className="value" style={{ fontSize: 22 }}>{v}</div>
          </div>
        ))}
      </div>

      <div className="grid g2">
        <Card icon="pipe" title="Hydraulic model">
          <p className="small muted" style={{ marginTop: 0 }}>Friction losses in every main use the Hazen–Williams equation:</p>
          <Eq>h<sub>f</sub> = 10.67 · L · Q<sup>1.852</sup> / (C<sup>1.852</sup> · D<sup>4.87</sup>)</Eq>
          <p className="small muted">
            Each pumping station solves its operating point where the combined pump curve meets the system curve (static
            lift to the destination reservoir plus friction). Pump curves are derived from each station’s duty point;
            variable-speed drives follow the affinity laws:
          </p>
          <Eq>H<sub>pump</sub>(Q) = H<sub>0</sub>·s² − a·(Q/n)²  =  H<sub>s</sub> + h<sub>f</sub>(Q)</Eq>
          <p className="small muted">
            Reservoir levels follow a mass balance, dh/dt = (Q<sub>in</sub> − Q<sub>out</sub>) / A. DMA pressure at the
            critical point is the reservoir head minus elevation and feeder friction.
          </p>
        </Card>
        <Card icon="energy" tone="energy" title="Energy accounting">
          <p className="small muted" style={{ marginTop: 0 }}>Electrical input of each running pump set:</p>
          <Eq>P = ρ · g · Q · H / (η<sub>pump</sub> · η<sub>motor</sub>)</Eq>
          <p className="small muted">
            Pump efficiency follows a parabola around the best efficiency point, so throttled or over-pumped operation
            costs more energy. Intake and treatment processes add a specific energy per m³ produced. The headline
            indicator is:
          </p>
          <Eq>kWh/m³ = Σ (pumping + treatment + intake energy) / volume delivered to customers</Eq>
          <p className="small muted">
            Because the denominator is water that reaches a tap, leakage raises the energy intensity directly: every
            leaking cubic metre was already treated and pumped.
          </p>
        </Card>
        <Card icon="leak" tone="crit" title="Demand and leakage">
          <p className="small muted" style={{ marginTop: 0 }}>
            Consumer demand = base demand × diurnal profile × day-of-week factor × temperature factor × scenario, with
            measurement noise. Background leakage is pressure dependent (FAVAD), bursts behave as orifices:
          </p>
          <Eq>L = L<sub>0</sub> · (P / P<sub>0</sub>)<sup>N1</sup>,  N1 = 1.0 (background), 0.5 (bursts)</Eq>
          <p className="small muted">
            Detection uses inlet/outlet flow balance on transmission mains, DMA inflow residuals against the twin’s
            expected flow, and minimum night flow. Detection needs the signal to persist, so small leaks in large
            DMAs are often only caught at night, as in practice.
          </p>
        </Card>
        <Card icon={Cpu} title="Forecasting and technology">
          <p className="small muted" style={{ marginTop: 0 }}>
            Short-term demand uses multiplicative Holt-Winters with a 168-hour season, tuned by grid search and
            back-tested against a seasonal-naive benchmark. Long-term planning compounds population growth and
            per-capita demand against installed capacity and NRW reduction.
          </p>
          <p className="small muted">
            Built with React 19, Vite, React Router and Recharts. The simulation runs entirely in the browser, with
            no backend. It deploys as a static single-page app on Netlify.
          </p>
          <p className="small muted" style={{ marginBottom: 0 }}>
            Controls: use the speed selector in the top bar to run the clock from 1 simulated minute per second up to 1
            hour per second, pause, or step forward an hour.
          </p>
        </Card>
      </div>
    </>
  );
}
