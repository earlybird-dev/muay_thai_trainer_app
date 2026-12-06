import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react';
import { fmtSec, stepSeconds } from '../lib/customTimes';

export interface TimeRow {
  label: ReactNode;
  /** Shown after the time, e.g. "each side". */
  note?: string;
  rest?: boolean;
  /** A count (rounds), not a time: steps by 1. */
  count?: boolean;
  /** Part of the group above it (the time of each round, the rest between): indented. */
  sub?: boolean;
}

const MAX_COUNT = 50;
const fmtCount = (n: number) => `${n} round${n === 1 ? '' : 's'}`;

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
  // Held-down buttons step again and again, so they read the newest times, not the ones from their render.
  const latest = useRef(times);
  latest.current = times;
  /** One step; false when it changed nothing (at 0). */
  const set = (i: number, dir: 1 | -1) => {
    const cur = latest.current;
    const next = rows[i]?.count ? Math.min(MAX_COUNT, Math.max(0, cur[i] + dir)) : stepSeconds(cur[i], dir);
    if (next === cur[i]) return false;
    const all = cur.map((t, j) => (j === i ? next : t));
    latest.current = all;
    onChange(all);
    return true;
  };
  return (
    <div className="time-editor">
      <ol>
        {rows.map((r, i) => (
          <li key={i} className={`${r.rest ? 'te-rest' : ''} ${r.sub ? 'te-sub' : ''} ${times[i] === 0 ? 'te-skip' : ''}`}>
            <span className="te-label">{r.label}</span>
            <span className="te-ctrl">
              <HoldButton label={r.count ? 'Fewer rounds' : 'Less time'} disabled={times[i] === 0} onStep={() => set(i, -1)}>
                −
              </HoldButton>
              <span className="te-val">
                {times[i] === 0 ? 'Skip' : r.count ? fmtCount(times[i]) : fmtSec(times[i])}
                {r.note && times[i] > 0 && <small> {r.note}</small>}
              </span>
              <HoldButton label={r.count ? 'More rounds' : 'More time'} onStep={() => set(i, 1)}>
                +
              </HoldButton>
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

/**
 * A − / + button: tap for one step, or hold it down to keep stepping, slowly at first and then faster.
 * onStep returns false when there's nothing left to step (at 0), which stops the repeat.
 */
function HoldButton({ label, disabled, onStep, children }: { label: string; disabled?: boolean; onStep: () => boolean; children: ReactNode }) {
  const timer = useRef(0);
  const stop = () => {
    window.clearTimeout(timer.current);
    timer.current = 0;
  };
  useEffect(() => stop, []);

  const start = (e: PointerEvent) => {
    if (e.button !== 0) return;
    stop();
    if (!onStep()) return;
    let n = 0;
    const tick = () => {
      if (!onStep()) return stop();
      n++;
      timer.current = window.setTimeout(tick, n < 6 ? 160 : n < 16 ? 90 : 50);
    };
    timer.current = window.setTimeout(tick, 400);
    // A disabled button (just reached 0) won't get its own pointerup, so listen on the window too.
    window.addEventListener('pointerup', stop, { once: true });
    window.addEventListener('pointercancel', stop, { once: true });
  };

  return (
    <button
      type="button"
      className="te-btn"
      aria-label={label}
      disabled={disabled}
      onPointerDown={start}
      onPointerLeave={stop}
      onContextMenu={(e) => e.preventDefault()}
      // Keyboard (Enter / Space) arrives as a click with no pointer: one step each.
      onClick={(e) => {
        if (e.detail === 0) onStep();
      }}
    >
      {children}
    </button>
  );
}
