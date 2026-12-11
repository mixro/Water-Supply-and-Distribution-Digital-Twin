import { fmtDateTime } from '../sim/time.js';

const TYPE_LABEL = {
  alarm: ['crit', 'Alarm'],
  clear: ['good', 'Clear'],
  leak: ['serious', 'Leak'],
  crew: ['info', 'Crew'],
  repair: ['good', 'Repair'],
  pump: ['neutral', 'Pump'],
  operator: ['info', 'Operator'],
  system: ['neutral', 'System'],
};

export default function EventFeed({ events, limit = 12, filter }) {
  const list = (filter ? events.filter(filter) : events).slice(0, limit);
  if (!list.length) return <div className="empty">No events yet.</div>;
  return (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column' }}>
      {list.map((e, i) => {
        const [kind, label] = TYPE_LABEL[e.type] ?? ['neutral', e.type];
        return (
          <li key={`${e.time}-${i}`} style={{ display: 'grid', gridTemplateColumns: '92px 78px 1fr', gap: 10, padding: '8px 0', borderBottom: '1px solid rgba(29,51,82,0.6)', alignItems: 'start' }}>
            <span className="mono tiny muted" style={{ paddingTop: 2 }}>{fmtDateTime(e.time)}</span>
            <span><span className={`badge ${kind}`}>{label}</span></span>
            <span className="small" style={{ color: 'var(--text-2)' }}>{e.message}</span>
          </li>
        );
      })}
    </ul>
  );
}
