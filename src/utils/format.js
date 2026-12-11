export const nf0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export const nf1 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const nf2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const nf3 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 });

export const f0 = (x) => (Number.isFinite(x) ? nf0.format(x) : '–');
export const f1 = (x) => (Number.isFinite(x) ? nf1.format(x) : '–');
export const f2 = (x) => (Number.isFinite(x) ? nf2.format(x) : '–');
export const f3 = (x) => (Number.isFinite(x) ? nf3.format(x) : '–');
export const pct = (x, d = 0) => (Number.isFinite(x) ? `${x.toFixed(d)} %` : '–');

/** Compact number: 12.3k, 4.5M. */
export function compact(x, digits = 1) {
  if (!Number.isFinite(x)) return '–';
  const a = Math.abs(x);
  if (a >= 1e9) return `${(x / 1e9).toFixed(digits)}B`;
  if (a >= 1e6) return `${(x / 1e6).toFixed(digits)}M`;
  if (a >= 1e3) return `${(x / 1e3).toFixed(digits)}k`;
  return x.toFixed(0);
}

export const tzs = (x) => `TZS ${compact(x, 2)}`;

export function duration(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '–';
  const m = Math.round(ms / 60000);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} h ${m % 60} min`;
  return `${Math.floor(h / 24)} d ${h % 24} h`;
}
