import { Link } from 'react-router-dom';
import Icon from './Icon';
import { TECH_BY_ID } from '../data/techniques';

/** What a session hands to History when it ends. */
export interface FinishedSummary {
  early: boolean;
  drill: boolean;
  /** A mobility session: the routine's name. */
  mobility?: string;
  /** An endurance session: its name. */
  endurance?: string;
  completed: number;
  blocks: number;
  callouts: number;
  seconds: number;
  planId?: string;
  techniqueId?: string;
}

/** "Session complete" summary shown at the top of History right after a session. */
export default function FinishedCard({ s, onClose }: { s: FinishedSummary; onClose: () => void }) {
  const unit = s.mobility ? 'stretches' : s.endurance ? (s.completed === 1 ? 'block' : 'blocks') : s.drill ? (s.completed === 1 ? 'combo drilled' : 'combos drilled') : s.completed === 1 ? 'round' : 'rounds';
  const calls = s.drill ? (s.callouts === 1 ? 'rep' : 'reps') : s.callouts === 1 ? 'combo called' : 'combos called';
  const tech = s.techniqueId ? TECH_BY_ID[s.techniqueId] : undefined;
  const mins = Math.floor(s.seconds / 60);
  const secs = String(s.seconds % 60).padStart(2, '0');
  return (
    <section className="card finished-card" aria-live="polite">
      <div className="finished-head">
        <span className="finished-badge" aria-hidden>
          {s.early ? '■' : '✓'}
        </span>
        <div>
          <h2>{s.early ? 'Session ended' : 'Session complete — great work!'}</h2>
          <p className="muted small">
            {s.mobility || s.endurance ? `${s.mobility ?? s.endurance} · ` : ''}
            {s.completed}/{s.blocks} {unit} · {s.mobility || s.endurance ? '' : `${s.callouts} ${calls} · `}
            {mins}:{secs}
          </p>
        </div>
        <button type="button" className="finished-close" aria-label="Dismiss" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="row">
        {s.planId ? (
          <Link className="btn primary" to={`/plans/${s.planId}`}>
            <Icon name="back" />
            Back to plan
          </Link>
        ) : tech ? (
          <Link className="btn primary" to={`/learn/${tech.id}`}>
            <Icon name="back" />
            Back to learn
          </Link>
        ) : null}
        <Link className={`btn ${s.planId || tech ? '' : 'primary'}`} to={s.mobility ? '/train/mobility' : s.endurance ? '/train/endurance' : '/train'}>
          <Icon name="play" />
          Train again
        </Link>
      </div>
    </section>
  );
}
