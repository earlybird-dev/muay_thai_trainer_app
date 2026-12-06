import type { LaunchState } from './useStartWorkout';
import type { Routine } from '../data/mobility';
import type { EnduranceSession } from '../data/endurance';

/**
 * The session currently being trained, kept on this device so a refresh, a swipe back or
 * switching tabs doesn't lose it. The plan is rebuilt from the same seed, so the combo
 * order is identical, and the clock picks up where it left off.
 */
export interface RoundsActive {
  kind?: 'rounds';
  /** History entry key of the session screen, so a refresh of that same entry resumes it. */
  key: string;
  launch: LaunchState;
  seed: number;
  /** Session clock in ms when last saved. */
  elapsed: number;
  callouts: number;
  used: string[];
  savedAt: number;
}

/** A Mobility routine in progress (with your times already applied). */
export interface MobilityActive {
  kind: 'mobility';
  key: string;
  routine: Routine;
  /** The preset routine and the plan it was started from, if any. */
  routineId?: string;
  planId?: string;
  seed: number;
  elapsed: number;
  savedAt: number;
}

/** An Endurance session in progress (with your times already applied). */
export interface EnduranceActive {
  kind: 'endurance';
  key: string;
  session: EnduranceSession;
  /** The preset session and the plan it was started from, if any. */
  presetId?: string;
  planId?: string;
  seed: number;
  elapsed: number;
  calls: number;
  savedAt: number;
}

/** Only one session waits to be resumed at a time: starting another replaces it. */
export type ActiveSession = RoundsActive | MobilityActive | EnduranceActive;
type Unsaved<T> = T extends unknown ? Omit<T, 'savedAt'> : never;

const valid = (s: ActiveSession | null): boolean =>
  !!s &&
  (s.kind === 'mobility'
    ? Array.isArray(s.routine?.items)
    : s.kind === 'endurance'
      ? Array.isArray(s.session?.blocks)
      : !!s.launch?.config && Array.isArray(s.launch.pool));

/** Where its session screen is. */
export const activeSessionPath = (s: ActiveSession) =>
  s.kind === 'mobility' ? '/train/mobility/session' : s.kind === 'endurance' ? '/train/endurance/session' : '/train/session';

/** What it is, for the "Session in progress" bar. */
export const activeSessionLabel = (s: ActiveSession) =>
  s.kind === 'mobility' ? s.routine.name : s.kind === 'endurance' ? s.session.name : s.launch.config.mode === 'drill' ? 'Combo drill' : 'Rounds';

const STORAGE_KEY = 'mt-active-session';
/** Older than this and it's not "the session I was just doing" any more. */
const MAX_AGE_MS = 6 * 60 * 60 * 1000;

export function loadActiveSession(): ActiveSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as ActiveSession;
    if (!valid(s) || Date.now() - s.savedAt > MAX_AGE_MS) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return s;
  } catch {
    return null;
  }
}

export function saveActiveSession(s: Unsaved<ActiveSession>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...s, savedAt: Date.now() }));
  } catch {
    /* storage full or blocked: the session still runs, it just can't be resumed */
  }
  notify();
}

export function clearActiveSession() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
  notify();
}

// Same-tab listeners (the storage event only fires in other tabs).
const listeners = new Set<() => void>();
function notify() {
  listeners.forEach((l) => l());
}
export function onActiveSessionChange(fn: () => void) {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => e.key === STORAGE_KEY && fn();
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener('storage', onStorage);
  };
}
