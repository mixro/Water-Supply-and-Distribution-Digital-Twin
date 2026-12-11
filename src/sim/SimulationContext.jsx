import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createSimulation } from './engine.js';

const SimContext = createContext(null);

/** Simulated minutes advanced per real second for each speed setting. */
export const SPEEDS = [
  { id: 'x60', label: '1 min/s', minutesPerSecond: 1 },
  { id: 'x300', label: '5 min/s', minutesPerSecond: 5 },
  { id: 'x900', label: '15 min/s', minutesPerSecond: 15 },
  { id: 'x3600', label: '1 h/s', minutesPerSecond: 60 },
];

const TICK_MS = 250;

export function SimulationProvider({ children }) {
  const simRef = useRef(null);
  if (!simRef.current) simRef.current = createSimulation({ seed: Math.floor(Math.random() * 1e9) });
  const [version, setVersion] = useState(0);
  const [running, setRunning] = useState(true);
  const [speedId, setSpeedId] = useState('x60');
  const carry = useRef(0);

  const speed = SPEEDS.find((s) => s.id === speedId) ?? SPEEDS[0];

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => {
      carry.current += (speed.minutesPerSecond * TICK_MS) / 1000;
      const whole = Math.floor(carry.current);
      if (whole > 0) {
        carry.current -= whole;
        simRef.current.advance(whole);
        setVersion((v) => v + 1);
      }
    }, TICK_MS);
    return () => clearInterval(id);
  }, [running, speed.minutesPerSecond]);

  const act = useCallback((fn) => (...args) => {
    const out = fn(...args);
    setVersion((v) => v + 1);
    return out;
  }, []);

  const actions = useMemo(() => {
    const sim = simRef.current;
    return {
      createLeak: act(sim.createLeak),
      dispatchRepair: act(sim.dispatchRepair),
      setPumpMode: act(sim.setPumpMode),
      setScenario: act(sim.setScenario),
      setPlantAvailability: act(sim.setPlantAvailability),
      acknowledge: act(sim.acknowledge),
      acknowledgeAll: act(sim.acknowledgeAll),
      stepHour: act(() => sim.advance(60)),
      setOutage: act(sim.setOutage),
      resetScenario: act(sim.resetScenario),
      applyStack: act((fn) => fn(sim)),
    };
  }, [act]);

  const value = {
    sim: simRef.current.state,
    version,
    running,
    setRunning,
    speedId,
    setSpeedId,
    speed,
    actions,
  };
  return <SimContext.Provider value={value}>{children}</SimContext.Provider>;
}

export function useSim() {
  const ctx = useContext(SimContext);
  if (!ctx) throw new Error('useSim must be used inside <SimulationProvider>');
  return ctx;
}
