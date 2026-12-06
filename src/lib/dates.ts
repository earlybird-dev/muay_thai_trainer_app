/** Dates are always shown dd/mm/yyyy, whatever the device's language. */
const pad = (n: number) => String(n).padStart(2, '0');

/** "06/12/2026" */
export const fmtDate = (d: Date) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;

/** "Sun 06/12/2026" */
export const fmtDayDate = (d: Date) => `${d.toLocaleDateString(undefined, { weekday: 'short' })} ${fmtDate(d)}`;

/** "14:20" / "2:20 pm" (the device's clock style). */
export const fmtTime = (d: Date, withZone = false) =>
  d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', ...(withZone ? { timeZoneName: 'short' as const } : {}) });
