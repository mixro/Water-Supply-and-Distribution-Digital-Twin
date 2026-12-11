// Simulation clock helpers. The twin runs on East Africa Time (UTC+3, no daylight saving).
export const TZ = 'Africa/Dar_es_Salaam';
const OFFSET_MS = 3 * 3600 * 1000;
export const MIN = 60 * 1000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

/** Fractional hour of day (0–24) in EAT. */
export function hourOf(ms) {
  const local = (ms + OFFSET_MS) % DAY;
  return local / HOUR;
}

/** Day of week in EAT, 0 = Sunday. */
export function dayOfWeek(ms) {
  return new Date(ms + OFFSET_MS).getUTCDay();
}

/** YYYY-MM-DD in EAT. */
export function dayKey(ms) {
  return new Date(ms + OFFSET_MS).toISOString().slice(0, 10);
}

const timeFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false });
const dateFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
const shortFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
const dayFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', day: '2-digit' });

export const fmtTime = (ms) => timeFmt.format(ms);
export const fmtDate = (ms) => dateFmt.format(ms);
export const fmtDateTime = (ms) => shortFmt.format(ms);
export const fmtDay = (ms) => dayFmt.format(ms);

/** Interpolated diurnal factor for a fractional hour. */
export function interpHourly(profile, hour) {
  const h0 = Math.floor(hour) % 24;
  const h1 = (h0 + 1) % 24;
  const f = hour - Math.floor(hour);
  return profile[h0] * (1 - f) + profile[h1] * f;
}
