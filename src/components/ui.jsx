import { CircleCheck, TriangleAlert, Siren, Info } from 'lucide-react';

export function Card({ title, sub, right, children, flush, className = '', style }) {
  return (
    <section className={`card ${className}`} style={style}>
      {(title || right) && (
        <div className="card-h">
          <div>
            {title && <h3>{title}</h3>}
            {sub && <div className="sub">{sub}</div>}
          </div>
          {right && <div className="right">{right}</div>}
        </div>
      )}
      <div className={`card-b ${flush ? 'flush' : ''}`}>{children}</div>
    </section>
  );
}

export function Kpi({ icon: Icon, label, value, unit, foot, hero, children }) {
  return (
    <div className={`card kpi ${hero ? 'hero' : ''}`}>
      <div className="label">
        {Icon && <Icon />}
        {label}
      </div>
      <div className="value">
        {value}
        {unit && <span className="unit">{unit}</span>}
      </div>
      {foot && <div className="foot">{foot}</div>}
      {children}
    </div>
  );
}

const STATUS_ICON = { good: CircleCheck, warn: TriangleAlert, serious: TriangleAlert, crit: Siren, info: Info, neutral: Info };

/** Status is never colour alone: every badge carries an icon and a label. */
export function Status({ kind = 'neutral', children }) {
  const Icon = STATUS_ICON[kind] ?? Info;
  return (
    <span className={`badge ${kind}`}>
      <Icon />
      {children}
    </span>
  );
}

export const SEVERITY_KIND = { critical: 'crit', warning: 'warn', info: 'info' };

export function Meter({ value, max = 1, color }) {
  const w = Math.max(0, Math.min(1, value / max)) * 100;
  return (
    <div className="meter">
      <span style={{ width: `${w}%`, background: color }} />
    </div>
  );
}

export function PageIntro({ title, children, right }) {
  return (
    <div className="row wrap" style={{ justifyContent: 'space-between', alignItems: 'flex-end', gap: 14 }}>
      <div style={{ maxWidth: 860 }}>
        <h1 style={{ fontSize: 22 }}>{title}</h1>
        {children && <p className="muted" style={{ margin: '6px 0 0' }}>{children}</p>}
      </div>
      {right && <div className="row wrap">{right}</div>}
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} className={value === t.id ? 'on' : ''} onClick={() => onChange(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}
