// Consumer demand model shared by the simulator and the forecasting module.
import { DIURNAL } from './network.js';
import { hourOf, dayOfWeek, interpHourly, DAY } from './time.js';

const DOW_FACTOR = [0.91, 1.0, 1.01, 1.0, 1.01, 1.02, 0.96]; // Sun..Sat

/** Ambient temperature (°C): diurnal swing plus a seasonal cycle peaking in Feb. */
export function temperature(ms) {
  const h = hourOf(ms);
  const doy = (ms / DAY) % 365.25;
  const seasonal = 1.8 * Math.cos((2 * Math.PI * (doy - 45)) / 365.25);
  return 27.5 + seasonal + 3.8 * Math.sin((2 * Math.PI * (h - 9)) / 24);
}

/** Demand elasticity to temperature: roughly +1.2 % per °C above 28 °C. */
export function temperatureFactor(ms) {
  return 1 + 0.012 * (temperature(ms) - 28);
}

export function dowFactor(ms) {
  return DOW_FACTOR[dayOfWeek(ms)];
}

/** Expected (noise-free) consumption of a zone in m³/h. */
export function expectedConsumption(zone, ms, scenarioFactor = 1) {
  return zone.baseDemand * interpHourly(DIURNAL, hourOf(ms)) * dowFactor(ms) * temperatureFactor(ms) * scenarioFactor;
}
