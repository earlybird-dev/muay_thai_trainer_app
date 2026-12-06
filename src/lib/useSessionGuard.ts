import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDialog } from '../components/Dialog';
import { activeSessionLabel, activeSessionPath, loadActiveSession } from './activeSession';

const clock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * One session at a time: call before starting one. Returns true when it's free to start. If a session is
 * waiting to be resumed it doesn't start; it says so and offers to go back to it (End is on its screen).
 * Synchronous, so a start that goes ahead still runs inside the tap (audio unlock).
 */
export function useSessionGuard() {
  const navigate = useNavigate();
  const dialog = useDialog();
  return useCallback((): boolean => {
    const active = loadActiveSession();
    if (!active) return true;
    void dialog
      .confirm({
        title: 'You have a session in progress',
        message: `${activeSessionLabel(active)} is paused at ${clock(active.elapsed)}. Resume it, or end it, before starting a new one.`,
        confirmLabel: 'Resume it',
        cancelLabel: 'Not now',
      })
      .then((ok) => ok && navigate(activeSessionPath(active)));
    return false;
  }, [navigate, dialog]);
}
