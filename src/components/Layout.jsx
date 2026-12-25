import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigationType, Link } from 'react-router-dom';
import { Menu, Pause, Play, Bell, SkipForward, Sun, Moon, X, LayoutGrid, GraduationCap, ArrowRight } from 'lucide-react';
import { useTheme } from '../theme/ThemeContext.jsx';
import Logo from './Logo.jsx';
import LiveTicker from './LiveTicker.jsx';
import { NAV, TITLES } from './nav.js';
import { lessonForPage } from '../learn/catalog.js';
import { useSim, SPEEDS } from '../sim/SimulationContext.jsx';
import { fmtTime, fmtDate } from '../sim/time.js';


export default function Layout() {
  const { sim, running, setRunning, speedId, setSpeedId, actions } = useSim();
  const [open, setOpen] = useState(false);
  const { theme, toggle } = useTheme();
  const loc = useLocation();
  const bnRef = useRef(null);
  useEffect(() => setOpen(false), [loc.pathname]);
  // a newly opened page starts at the top; going back keeps the browser's own position
  const navType = useNavigationType();
  useEffect(() => {
    if (navType !== 'POP') window.scrollTo(0, 0);
  }, [loc.pathname]);
  // keep the current page's icon in view in the scrolling bottom bar
  useEffect(() => {
    const el = bnRef.current?.querySelector('a.active');
    if (el) el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [loc.pathname]);

  const base = '/' + (loc.pathname.split('/')[1] ?? '');
  const lesson = lessonForPage(base);
  const title = TITLES[base] ?? 'AquaTwin';
  useEffect(() => {
    document.title = `${title} · AquaTwin`;
  }, [title]);

  const counts = {
    leaks: sim.leaks.filter((l) => l.status === 'detected').length,
    alarms: sim.alarms.filter((a) => !a.cleared && !a.acknowledged).length,
    scenario: sim.scenario.label ? 1 : 0,
  };

  return (
    <div className="app">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand-row">
          <Link to="/" className="brand" style={{ textDecoration: 'none', color: 'inherit' }}>
            <Logo />
            <div>
              <div className="brand-name">AquaTwin</div>
              <div className="brand-sub">Water Digital Twin</div>
            </div>
          </Link>
          <button className="btn icon ghost drawer-close" onClick={() => setOpen(false)} aria-label="Close menu"><X /></button>
        </div>
        <nav className="nav">
          {NAV.map((n, i) =>
            n.section ? (
              <div key={i} className="nav-section">{n.section}</div>
            ) : (
              <NavLink key={n.to} to={n.to} end={n.end}>
                <n.icon />
                {n.label}
                {n.badge && counts[n.badge] > 0 && <span className="count-badge" style={{ marginLeft: 'auto', ...(n.badge === 'scenario' ? { background: 'var(--warn)', color: '#1a1200' } : {}) }}>{n.badge === 'scenario' ? 'ON' : counts[n.badge]}</span>}
              </NavLink>
            ),
          )}
        </nav>
        <div className="drawer-controls">
          <div className="nav-section" style={{ padding: '0 0 8px' }}>Simulation speed</div>
          <div className="seg" role="group" aria-label="Simulation speed">
            {SPEEDS.map((s) => (
              <button key={s.id} className={speedId === s.id ? 'on' : ''} onClick={() => setSpeedId(s.id)}>
                {s.label}
              </button>
            ))}
          </div>
        </div>
        <div className="sidebar-foot">
          Simulated data for demonstration. Not an official system of any water utility.
        </div>
      </aside>
      {open && <div onClick={() => setOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 10, background: 'rgba(0,0,0,0.4)' }} />}

      <div className="main">
        <header className="topbar">
          <button className="btn icon ghost menu-btn" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu />
          </button>
          <div className="page-title">{title}</div>
          <span className="sim-pill hide-sm">Simulated data</span>
          {sim.scenario.label && (
            <Link to="/simulation" className="scenario-pill hide-sm" title={sim.scenario.label}>
              Scenario: {sim.scenario.label}
            </Link>
          )}
          <div className="spacer" />
          <div className="seg hide-sm" role="group" aria-label="Simulation speed">
            {SPEEDS.map((s) => (
              <button key={s.id} className={speedId === s.id ? 'on' : ''} onClick={() => setSpeedId(s.id)}>
                {s.label}
              </button>
            ))}
          </div>
          <button className="btn icon" onClick={() => setRunning(!running)} aria-label={running ? 'Pause simulation' : 'Resume simulation'} title={running ? 'Pause' : 'Resume'}>
            {running ? <Pause /> : <Play />}
          </button>
          <button className="btn icon hide-sm" onClick={actions.stepHour} title="Advance 1 hour" aria-label="Advance one hour">
            <SkipForward />
          </button>
          <button
            className="btn icon ghost theme-toggle"
            onClick={toggle}
            aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
            title={theme === 'light' ? 'Dark theme' : 'Light theme'}
          >
            <span className="tt-icon" key={theme}>{theme === 'light' ? <Moon /> : <Sun />}</span>
          </button>
          <Link to="/alarms" className={`btn icon ghost ${counts.alarms > 0 ? 'bell-ring' : ''}`} style={{ position: 'relative' }} aria-label="Alarms">
            <Bell />
            {counts.alarms > 0 && (
              <span className="count-badge" style={{ position: 'absolute', top: -4, right: -6 }}>{counts.alarms}</span>
            )}
          </Link>
          <div className="row" style={{ gap: 10 }}>
            <span className={`live-dot ${running ? '' : 'paused'}`} />
            <div className="clock">
              <span className="t">{fmtTime(sim.time)}</span>
              <span className="d hide-sm">{fmtDate(sim.time)} · EAT</span>
            </div>
          </div>
        </header>
        <LiveTicker />
        <main className="content page-enter" key={base}>
          {lesson && (
            <Link to={`/learn/${lesson.id}`} className="lesson-hint">
              <GraduationCap /> <span>Learn how this works: <strong>Lesson {lesson.n}, {lesson.title}</strong></span> <ArrowRight />
            </Link>
          )}
          <Outlet />
        </main>
        <nav className="bottom-nav" aria-label="Quick navigation">
          <div className="bn-scroll" ref={bnRef}>
            {NAV.filter((n) => n.to).map((n) => {
              const badge = n.badge ? counts[n.badge] : 0;
              return (
                <NavLink key={n.to} to={n.to} end={n.end} title={n.label}>
                  <span className="bn-icon"><n.icon />{badge > 0 && <span className={`bn-badge ${n.badge === 'scenario' ? 'dot' : ''}`}>{n.badge === 'scenario' ? '' : badge}</span>}</span>
                  <span>{n.short ?? n.label}</span>
                </NavLink>
              );
            })}
          </div>
          <button onClick={() => setOpen(true)} className={`bn-more ${open ? 'active' : ''}`} aria-label="Open full menu">
            <span className="bn-icon"><LayoutGrid /></span>
            <span>More</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
