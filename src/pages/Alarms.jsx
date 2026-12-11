import { useState } from 'react';
import { Check, CheckCheck, BellRing, ScrollText } from 'lucide-react';
import { useSim } from '../sim/SimulationContext.jsx';
import { byId } from '../sim/network.js';
import { Card, PageIntro, Status, SEVERITY_KIND } from '../components/ui.jsx';
import EventFeed from '../components/EventFeed.jsx';
import { fmtDateTime } from '../sim/time.js';
import { duration } from '../utils/format.js';

const SEV = ['all', 'critical', 'warning', 'info'];
const EVENT_TYPES = ['all', 'alarm', 'clear', 'leak', 'crew', 'repair', 'pump', 'operator', 'system'];

export default function Alarms() {
  const { sim, actions } = useSim();
  const [sev, setSev] = useState('all');
  const [view, setView] = useState('active');
  const [etype, setEtype] = useState('all');
  const list = sim.alarms
    .filter((a) => (view === 'active' ? !a.cleared : true))
    .filter((a) => sev === 'all' || a.severity === sev);
  const active = sim.alarms.filter((a) => !a.cleared);
  const count = (s) => active.filter((a) => a.severity === s).length;

  return (
    <>
      <PageIntro
        title="Alarms & events"
        icon={BellRing}
        tone="crit"
        right={
          <button className="btn" onClick={actions.acknowledgeAll} disabled={!active.some((a) => !a.acknowledged)}>
            <CheckCheck /> Acknowledge all
          </button>
        }
      >
        Condition-based alarms from the twin’s SCADA layer: leaks, pressure, storage levels, pump trips and energy
        efficiency. Alarms clear automatically when the condition recovers; leak alarms clear once the repair is complete.
      </PageIntro>

      <div className="row wrap">
        <Status kind="crit">{count('critical')} critical</Status>
        <Status kind="warn">{count('warning')} warning</Status>
        <Status kind="info">{count('info')} advisory</Status>
        <span className="spacer" style={{ flex: 1 }} />
        <div className="seg">
          {['active', 'history'].map((v) => (
            <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{v === 'active' ? 'Active' : 'All (history)'}</button>
          ))}
        </div>
        <div className="seg">
          {SEV.map((s) => (
            <button key={s} className={sev === s ? 'on' : ''} onClick={() => setSev(s)}>{s[0].toUpperCase() + s.slice(1)}</button>
          ))}
        </div>
      </div>

      <Card flush>
        {list.length === 0 ? (
          <div className="empty">No {view === 'active' ? 'active ' : ''}alarms{sev !== 'all' ? ` of severity ${sev}` : ''}. The network is operating normally.</div>
        ) : (
          <div className="table-wrap">
            <table className="t">
              <thead>
                <tr><th>Severity</th><th>Category</th><th>Asset</th><th>Message</th><th>Raised</th><th>Duration</th><th>State</th><th /></tr>
              </thead>
              <tbody>
                {list.map((a) => (
                  <tr key={a.id}>
                    <td><Status kind={SEVERITY_KIND[a.severity]}>{a.severity}</Status></td>
                    <td className="muted">{a.category}</td>
                    <td>{byId[a.asset]?.short ?? byId[a.asset]?.name ?? a.asset}</td>
                    <td style={{ maxWidth: 420 }}>{a.message}</td>
                    <td className="mono small">{fmtDateTime(a.raised)}</td>
                    <td className="small">{duration((a.cleared ?? sim.time) - a.raised)}</td>
                    <td>{a.cleared ? <Status kind="good">Cleared</Status> : a.acknowledged ? <Status kind="neutral">Acknowledged</Status> : <Status kind="warn">Unacknowledged</Status>}</td>
                    <td>
                      {!a.cleared && !a.acknowledged && (
                        <button className="btn sm" onClick={() => actions.acknowledge(a.id)}><Check /> Ack</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card icon={ScrollText} title="Event log" right={
        <select value={etype} onChange={(e) => setEtype(e.target.value)} aria-label="Event type">
          {EVENT_TYPES.map((t) => <option key={t} value={t}>{t === 'all' ? 'All events' : t[0].toUpperCase() + t.slice(1)}</option>)}
        </select>
      }>
        <EventFeed events={sim.events} limit={80} filter={etype === 'all' ? null : (e) => e.type === etype} />
      </Card>
    </>
  );
}
