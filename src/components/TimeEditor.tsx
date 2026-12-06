import type { ReactNode } from 'react';
import { fmtSec, stepSeconds } from '../lib/customTimes';

export interface TimeRow {
  label: ReactNode;
  /** Shown after the time, e.g. "each side". */
  note?: string;
  rest?: boolean;
}

/** A list of items, each with − / + to change its time (0 skips it), and a reset when changed. */
export default function TimeEditor({
  rows,
  times,
  onChange,
  onReset,
  custom,
}: {
  rows: TimeRow[];
  times: number[];
  onChange: (times: number[]) => void;
  onReset: () => void;
  custom: boolean;
}) {
  const set = (i: number, dir: 1 | -1) => onChange(times.map((t, j) => (j === i ? stepSeconds(t, dir) : t)));
  return (
    <div className="time-editor">
      <ol>
        {rows.map((r, i) => (
          <li key={i} className={`${r.rest ? 'te-rest' : ''} ${times[i] === 0 ? 'te-skip' : ''}`}>
            <span className="te-label">{r.label}</span>
            <span className="te-ctrl">
              <button type="button" className="te-btn" aria-label="Less time" disabled={times[i] === 0} onClick={() => set(i, -1)}>
                −
              </button>
              <span className="te-val">
                {times[i] === 0 ? 'Skip' : fmtSec(times[i])}
                {r.note && times[i] > 0 && <small> {r.note}</small>}
              </span>
              <button type="button" className="te-btn" aria-label="More time" onClick={() => set(i, 1)}>
                +
              </button>
            </span>
          </li>
        ))}
      </ol>
      <div className="te-foot">
        <span className="muted small">0 skips it.</span>
        {custom && (
          <button type="button" className="link-btn small" onClick={onReset}>
            Reset to default times
          </button>
        )}
      </div>
    </div>
  );
}
