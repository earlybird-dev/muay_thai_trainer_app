import type { CSSProperties } from 'react';
import Icon from './Icon';
import { formatClock } from '../lib/sessionEngine';

/**
 * Under a session's clock: the whole session's time, done so far / full length (both in ms), on a chip that
 * fills as the session goes.
 */
export default function SessionTotal({ t, total }: { t: number; total: number }) {
  const at = Math.min(t, total);
  return (
    <div className="session-total" style={{ '--done': `${(at / Math.max(1, total)) * 100}%` } as CSSProperties} aria-label="Total time">
      <Icon name="clock" />
      <b>{formatClock(Math.floor(at / 1000) * 1000)}</b>
      <span>/ {formatClock(total)}</span>
    </div>
  );
}
