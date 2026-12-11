import { useEffect, useRef, useState } from 'react';
import { CircleCheck, TriangleAlert, Siren, Info } from 'lucide-react';
import AssetIcon from './icons/AssetIcon.jsx';
import { Sparkline } from './charts.jsx';

/** Renders either a custom infrastructure icon (string name) or a lucide icon component. */
export function AnyIcon({ icon, size = 18, spin }) {
  if (!icon) return null;
  if (typeof icon === 'string') return <AssetIcon name={icon} size={size} spin={spin} />;
  const C = icon;
  return <C width={size} height={size} />;
}

export function IconTile({ icon, tone = 'water', size = 32, spin }) {
  return (
    <span className={`icon-tile tone-${tone}`} style={{ width: size, height: size }}>
      <AnyIcon icon={icon} size={Math.round(size * 0.55)} spin={spin} />
    </span>
  );
}

const NUM_RE = /^(.*?)(-?[\d,]*\.?\d+)(.*)$/s;

/**
 * Animated readout: tweens the numeric part of a formatted value (e.g. "TZS 2.78M", "10,986")
 * from its previous value and flashes briefly when it changes, like a live SCADA display.
 */
export function LiveValue({ text }) {
  const str = String(text ?? '');
  const m = str.match(NUM_RE);
  const target = m ? Number(m[2].replace(/,/g, '')) : NaN;
  const decimals = m && m[2].includes('.') ? m[2].split('.')[1].length : 0;
  const grouped = m ? m[2].includes(',') || Math.abs(target) >= 1000 : false;
  const [shown, setShown] = useState(target);
  const [flash, setFlash] = useState('');
  const from = useRef(target);
  const raf = useRef(0);
  useEffect(() => {
    if (!Number.isFinite(target)) return undefined;
    const start = performance.now();
    const a = Number.isFinite(from.current) ? from.current : target;
    if (a !== target) {
      setFlash(target > a ? 'up' : 'down');
      const t = setTimeout(() => setFlash(''), 700);
      const step = (now) => {
        const k = Math.min(1, (now - start) / 650);
        const e = 1 - Math.pow(1 - k, 3);
        setShown(a + (target - a) * e);
        if (k < 1) raf.current = requestAnimationFrame(step);
      };
      raf.current = requestAnimationFrame(step);
      from.current = target;
      return () => {
        cancelAnimationFrame(raf.current);
        clearTimeout(t);
      };
    }
    from.current = target;
    setShown(target);
    return undefined;
  }, [target]);
  if (!m || !Number.isFinite(target)) return <span>{str}</span>;
  const num = Number.isFinite(shown) ? shown : target;
  const body = grouped
    ? num.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
    : num.toFixed(decimals);
  return (
    <span className={`live-value ${flash}`}>
      {m[1]}
      {body}
      {m[3]}
    </span>
  );
}

export function Card({ title, sub, right, children, flush, className = "", style, icon, tone, id }) {
  return (
    <section id={id} className={`card ${className}`} style={style}>
      {(title || right) && (
        <div className="card-h">
          {icon && <IconTile icon={icon} tone={tone} size={30} />}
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

export function Kpi({ icon, label, value, unit, foot, hero, children, spark, tone = 'water' }) {
  return (
    <div className={`card kpi ${hero ? 'hero' : ''}`}>
      <div className="label">
        {icon && <IconTile icon={icon} tone={hero ? 'energy' : tone} size={26} />}
        {label}
      </div>
      <div className="value">
        <LiveValue text={value} />
        {unit && <span className="unit">{unit}</span>}
      </div>
      {foot && <div className="foot">{foot}</div>}
      {spark && spark.length > 2 && (
        <div className="kpi-spark">
          <Sparkline values={spark} width={92} height={30} color={hero ? 'var(--energy)' : 'var(--info)'} />
        </div>
      )}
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

export function PageIntro({ title, children, right, icon, tone = 'water' }) {
  return (
    <div className="row wrap page-intro" style={{ justifyContent: 'space-between', alignItems: 'flex-end', gap: 14 }}>
      <div className="row" style={{ maxWidth: 920, alignItems: 'flex-start', gap: 14 }}>
        {icon && <IconTile icon={icon} tone={tone} size={46} />}
        <div>
          <h1 style={{ fontSize: 22 }}>{title}</h1>
          {children && <p className="muted" style={{ margin: '6px 0 0' }}>{children}</p>}
        </div>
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
