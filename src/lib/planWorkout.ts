import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ENDURANCE_BY_ID, ENDURANCE_SESSIONS, type EnduranceSession } from '../data/endurance';
import { ROUTINE_BY_ID, ROUTINES, type Routine } from '../data/mobility';
import { unlockAudio } from './audio';
import { withRoutineTimes, withSessionTimes } from './customTimes';
import { enduranceSeconds } from './endurance';
import { fmtRoutineLength, routineSeconds } from './mobility';
import { primeTrainingMusic } from './music';
import { workoutSummary, type TrainPlan, type Workout } from './plans';
import type { AppData } from './storage';
import { useSessionGuard } from './useSessionGuard';
import { useStartWorkout } from './useStartWorkout';

/**
 * What a plan repeats: one of your saved workouts, or a Mobility routine / Endurance session. The plan's
 * workoutId holds the saved workout's id, or "mobility:<routine id>" / "endurance:<session id>" (the same id is
 * logged on the session, so it ticks the plan's day).
 */
export type PlanWorkout =
  | { kind: 'workout'; id: string; name: string; workout: Workout }
  | { kind: 'mobility'; id: string; name: string; routine: Routine }
  | { kind: 'endurance'; id: string; name: string; session: EnduranceSession };

export const mobilityWorkoutId = (routineId: string) => `mobility:${routineId}`;
export const enduranceWorkoutId = (sessionId: string) => `endurance:${sessionId}`;

export function resolvePlanWorkout(id: string, workouts: Workout[]): PlanWorkout | null {
  if (id.startsWith('mobility:')) {
    const routine = ROUTINE_BY_ID[id.slice(9)];
    return routine ? { kind: 'mobility', id, name: routine.name, routine } : null;
  }
  if (id.startsWith('endurance:')) {
    const session = ENDURANCE_BY_ID[id.slice(10)];
    return session ? { kind: 'endurance', id, name: session.name, session } : null;
  }
  const workout = workouts.find((w) => w.id === id);
  return workout ? { kind: 'workout', id, name: workout.name, workout } : null;
}

/** Everything a plan can repeat, grouped for the plan form's list. */
export function planWorkoutChoices(workouts: Workout[]) {
  return [
    { label: 'My workouts', items: workouts.map((w) => ({ id: w.id, name: w.name })) },
    { label: 'Mobility', items: ROUTINES.map((r) => ({ id: mobilityWorkoutId(r.id), name: r.name })) },
    { label: 'Endurance', items: ENDURANCE_SESSIONS.map((s) => ({ id: enduranceWorkoutId(s.id), name: s.name })) },
  ].filter((g) => g.items.length);
}

/** One line on what it is, with your own times applied (for a saved workout, not which combos it uses). */
export function planWorkoutSummary(pw: PlanWorkout, settings: AppData['settings']): string {
  if (pw.kind === 'workout') return workoutSummary(pw.workout, { withPool: false });
  if (pw.kind === 'mobility') {
    const r = withRoutineTimes(pw.routine, settings.mobilityTimes[pw.routine.id]);
    return `Mobility · ${r.items.length} stretches · Total time ${fmtRoutineLength(routineSeconds(r))}`;
  }
  const s = withSessionTimes(pw.session, settings.enduranceTimes[pw.session.id]);
  return `Endurance · Total time ${fmtRoutineLength(enduranceSeconds(s))}`;
}

/**
 * Start a plan's workout, whichever kind it is. Must run from a tap (audio unlock).
 * Returns false only when a saved workout has no combos to call.
 */
export function useStartPlanWorkout() {
  const navigate = useNavigate();
  const canStart = useSessionGuard();
  const startWorkout = useStartWorkout();
  return useCallback(
    (pw: PlanWorkout, plan: TrainPlan): boolean => {
      if (pw.kind === 'workout') return startWorkout(pw.workout, plan.id);
      if (!canStart()) return true;
      unlockAudio();
      primeTrainingMusic();
      if (pw.kind === 'mobility') navigate('/train/mobility/session', { state: { routineId: pw.routine.id, planId: plan.id } });
      else navigate('/train/endurance/session', { state: { sessionId: pw.session.id, planId: plan.id } });
      return true;
    },
    [navigate, startWorkout, canStart],
  );
}
