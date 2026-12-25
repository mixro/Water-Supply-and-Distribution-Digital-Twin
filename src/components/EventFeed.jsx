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
    <ul className="event-feed">
      {list.map((e, i) => {
        const [kind, label] = TYPE_LABEL[e.type] ?? ['neutral', e.type];
        return (
          <li key={`${e.time}-${i}`}>
            <span className="mono tiny muted" style={{ paddingTop: 2 }}>{fmtDateTime(e.time)}</span>
            <span><span className={`badge ${kind}`}>{label}</span></span>
            <span className="small event-text">{e.message}</span>
          </li>
        );
      })}
    </ul>
  );
}
