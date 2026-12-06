import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import DrillRing from '../components/DrillRing';
import MusicToggle from '../components/MusicToggle';
import type { FinishedSummary } from '../components/FinishedCard';
import { useDialog } from '../components/Dialog';
import { ROUTINES, ROUTINE_BY_ID, STRETCHES, STRETCH_BY_ID, type Routine } from '../data/mobility';
import StretchFigure from '../components/StretchFigure';
import StretchImage from '../components/StretchImage';
import { MOBILITY_PHRASES as MP, PHRASES } from '../data/phrases';
import { bell, ding, ensureAudioContext, preloadVoice, requestWakeLock, speak, stopSpeech, unlockAudio } from '../lib/audio';
import { primeTrainingMusic, setMusicScene, setVoiceRoom } from '../lib/music';
import { MusicLine } from '../components/NowPlaying';
import { NEXT_SEC, buildMobilityPlan, fmtRoutineLength, mobilityAt, mobilityProgress, routineSeconds, stretchesDone } from '../lib/mobility';
import { formatClock } from '../lib/sessionEngine';
import { sessionId } from '../lib/stats';
import { useSessionGuard } from '../lib/useSessionGuard';
import { useStore } from '../lib/store';
import TimeEditor from '../components/TimeEditor';
import { isCustom, routineDefaults, withRoutineTimes } from '../lib/customTimes';
import { clearActiveSession, loadActiveSession, saveActiveSession } from '../lib/activeSession';
import { mobilityWorkoutId } from '../lib/planWorkout';

/** Everything the coach says in a mobility session. */
const MOBILITY_VOICE = [PHRASES.getReady, PHRASES.firstUp, PHRASES.next, PHRASES.go, ...Object.values(MP), ...STRETCHES.map((s) => s.name)];

const sideLabel = (side?: 'left' | 'right') => (side === 'left' ? MP.leftSide : side === 'right' ? MP.rightSide : '');

/** Mobility: pick a routine, and set its times if you like. */
export function MobilityHome() {
  const canStart = useSessionGuard();
  const navigate = useNavigate();
  // Start downloading the coach's clips now, so the first session doesn't fall back to the device voice.
  useEffect(() => {
    ensureAudioContext();
    void preloadVoice(MOBILITY_VOICE);
  }, []);
  const { data, update } = useStore();
  const saved = data.settings.mobilityTimes;
  const setTimes = (id: string, times: number[] | null) =>
    update((d) => {
      const next = { ...d.settings.mobilityTimes };
      if (times) next[id] = times;
      else delete next[id];
      return { ...d, settings: { ...d.settings, mobilityTimes: next } };
    });
  const start = (r: Routine) => {
    if (!canStart()) return;
    unlockAudio();
    primeTrainingMusic();
    navigate('/train/mobility/session', { state: { routineId: r.id } });
  };
  return (
    <div className="page">
      <Link to="/train" className="back">
        ← Train
      </Link>
      <h1>Mobility</h1>
      <p className="muted">Guided stretching: each stretch is called out and timed, with a switch for left and right. Follow along on a mat.</p>
      <div className="mob-view">
        <span className="small muted">Show stretches as</span>
        <div className="seg" role="group" aria-label="Show stretches as">
          {(['illustration', 'animation'] as const).map((v) => (
            <button
              key={v}
              type="button"
              className={`seg-btn ${data.settings.stretchView === v ? 'on' : ''}`}
              aria-pressed={data.settings.stretchView === v}
              onClick={() => update((d) => ({ ...d, settings: { ...d.settings, stretchView: v } }))}
            >
              {v === 'illustration' ? 'Pictures' : 'Animation'}
            </button>
          ))}
        </div>
      </div>
      <ul className="list mob-routines">
        {ROUTINES.map((base) => {
          const defaults = routineDefaults(base);
          const times = saved[base.id]?.length === defaults.length ? saved[base.id] : defaults;
          const r = withRoutineTimes(base, times);
          const custom = isCustom(times, defaults);
          return (
            <li key={base.id} className="card mob-routine">
              <div className="mob-routine-head">
                <div>
                  <b className="mob-routine-name">{base.name}</b>
                  <span className="muted small">
                    {r.items.length ? fmtRoutineLength(routineSeconds(r)) : '0 min'} · {r.items.length} stretches{custom ? ' · your times' : ''}
                  </span>
                </div>
                <button className="btn primary" disabled={!r.items.length} onClick={() => start(base)}>
                  <Icon name="play" size={16} />
                  Start
                </button>
              </div>
              <p className="small mob-routine-blurb">{base.blurb}</p>
              <details className="mob-routine-list">
                <summary className="small">What’s in it · times</summary>
                <TimeEditor
                  rows={base.items.map((it) => {
                    const st = STRETCH_BY_ID[it.stretchId];
                    return {
                      label: (
                        <>
                          {st && (st.noArt ? <span className="te-thumb te-emoji" aria-hidden="true">{st.emoji}</span> : <StretchImage id={st.id} name={st.name} className="te-thumb" />)} {st?.name}
                        </>
                      ),
                      note: st?.perSide ? 'each side' : undefined,
                    };
                  })}
                  times={times}
                  custom={custom}
                  onChange={(t) => setTimes(base.id, t)}
                  onReset={() => setTimes(base.id, null)}
                />
              </details>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Mobility session screen: a new routine (its id in the navigation state), or the saved one picked up where it
 * stopped (a refresh, the app closed by accident, or the "Session in progress" bar).
 */
export function MobilitySession() {
  const location = useLocation();
  const { data } = useStore();
  const [start] = useState(() => {
    const st = location.state as { routineId?: string; planId?: string; endNow?: boolean } | null;
    const saved = loadActiveSession();
    const stored = saved?.kind === 'mobility' ? saved : null;
    const base = ROUTINE_BY_ID[st?.routineId ?? ''];
    if (base && !(stored && stored.key === location.key))
      return {
        routine: withRoutineTimes(base, data.settings.mobilityTimes[base.id]),
        routineId: base.id,
        planId: st?.planId,
        seed: Date.now(),
        sessionKey: location.key,
      };
    if (stored)
      return {
        routine: stored.routine,
        routineId: stored.routineId,
        planId: stored.planId,
        seed: stored.seed,
        sessionKey: stored.key,
        resume: stored.elapsed,
        endNow: !!st?.endNow,
      };
    return null;
  });
  if (!start || !start.routine.items.length) return <Navigate to="/train/mobility" replace />;
  return <MobilityRunner {...start} />;
}

function MobilityRunner({
  routine,
  routineId,
  planId,
  seed,
  sessionKey,
  resume,
  endNow,
}: {
  routine: Routine;
  /** The preset routine it came from, and the plan it was started from (both logged, to tick the plan's day). */
  routineId?: string;
  planId?: string;
  seed: number;
  sessionKey: string;
  resume?: number;
  endNow?: boolean;
}) {
  const { data, update } = useStore();
  const settings = data.settings;
  const navigate = useNavigate();
  const dialog = useDialog();
  const plan = useMemo(() => buildMobilityPlan(routine), [routine]);

  const [t, setT] = useState(resume ?? 0);
  // A resumed session waits for a tap (browsers also need one before they play sound again).
  const [paused, setPaused] = useState(!!resume);
  const [finished, setFinished] = useState(false);
  const clock = useRef({ base: performance.now(), offset: resume ?? 0 });
  const lastT = useRef(resume ?? 0);
  const lastIndex = useRef(-2);
  const logged = useRef(false);

  // Keep the routine on this device while it runs, so closing the app by accident doesn't lose it.
  const persist = () => {
    if (logged.current) return;
    saveActiveSession({ kind: 'mobility', key: sessionKey, routine, routineId, planId, seed, elapsed: Math.min(lastT.current, plan.total) });
  };
  const persistRef = useRef(persist);
  persistRef.current = persist;
  useEffect(() => {
    persistRef.current();
    const save = () => persistRef.current();
    const onVis = () => document.visibilityState === 'hidden' && save();
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      save();
      window.removeEventListener('pagehide', save);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const say = (text: string | string[]) => {
    if (settings.voice) speak(text, { voiceURI: settings.voiceURI, rate: settings.rate });
  };
  const sayRef = useRef(say);
  sayRef.current = say;

  // Get the recorded coach clips for this routine ready (no-op without clips).
  useEffect(() => {
    void preloadVoice(MOBILITY_VOICE);
  }, []);

  // Training music, dipped while the coach speaks; the screen stays on.
  useEffect(() => {
    setVoiceRoom('dip');
    let lock: { release: () => void } | null = null;
    void requestWakeLock().then((l) => (lock = l));
    return () => {
      lock?.release();
      if (!logged.current) stopSpeech();
    };
  }, []);

  const log = (elapsed: number, early: boolean) => {
    if (logged.current) return;
    logged.current = true;
    clearActiveSession();
    const done = stretchesDone(plan, elapsed);
    const seconds = Math.round(Math.min(elapsed, plan.total) / 1000);
    if (done > 0) {
      const work = plan.segments.filter((s) => s.kind === 'stretch').reduce((a, s) => a + (s.end - s.start), 0) / 1000;
      const finishedAt = Date.now();
      update((d) => ({
        ...d,
        history: [
          {
            id: sessionId(seed, finishedAt),
            date: new Date(finishedAt).toISOString(),
            mode: 'mobility' as const,
            rounds: plan.count,
            completedRounds: done,
            // Average work per stretch (both sides), so stretches × this ≈ time spent stretching.
            roundSec: Math.round(work / Math.max(1, plan.count)),
            restSec: NEXT_SEC,
            callouts: 0,
            combos: [routine.name],
            durationSec: seconds,
            ...(routineId ? { workoutId: mobilityWorkoutId(routineId) } : {}),
            ...(planId ? { planId } : {}),
          },
          ...d.history,
        ].slice(0, 500),
      }));
    }
    const summary: FinishedSummary = {
      early,
      drill: false,
      mobility: routine.name,
      completed: done,
      blocks: plan.count,
      callouts: 0,
      seconds,
      ...(planId ? { planId } : {}),
    };
    navigate(early ? '/history' : '/train/done', {
      replace: true,
      state: { finished: summary },
    });
  };
  const logRef = useRef(log);
  logRef.current = log;

  // Main clock: speak and chime as each part of the routine begins.
  useEffect(() => {
    if (paused || finished) return;
    clock.current.base = performance.now();
    let lastSave = clock.current.offset;
    const id = window.setInterval(() => {
      const now = clock.current.offset + (performance.now() - clock.current.base);
      const prev = lastT.current;
      lastT.current = now;
      setT(now);
      if (now - lastSave >= 1000) {
        lastSave = now;
        persistRef.current();
      }
      const at = mobilityAt(plan, now);

      if (at.index !== lastIndex.current) {
        lastIndex.current = at.index;
        const seg = at.segment;
        if (!seg) {
          if (settings.sounds) bell(2, 0.7);
          sayRef.current(MP.done);
          setFinished(true);
          logRef.current(plan.total, false);
          return;
        }
        const s = STRETCH_BY_ID[seg.stretchId];
        const side = sideLabel(seg.side);
        switch (seg.kind) {
          case 'prep':
            sayRef.current([PHRASES.getReady, PHRASES.firstUp, s.name, side]);
            break;
          case 'next':
            if (settings.sounds) ding(0.3);
            sayRef.current([PHRASES.next, s.name, side]);
            break;
          case 'switch':
            if (settings.sounds) ding(0.3);
            sayRef.current([MP.switchSides, MP.rightSide]);
            break;
          case 'stretch':
            if (settings.sounds) bell(1, 0.5);
            sayRef.current(s.type === 'static' ? MP.hold : PHRASES.go);
            break;
        }
        return;
      }
      // Last 3 seconds of a stretch: soft dings.
      const seg = at.segment;
      if (seg?.kind === 'stretch' && settings.sounds)
        for (const n of [3, 2, 1]) {
          const mark = seg.end - n * 1000;
          if (seg.end - seg.start > n * 1000 + 1000 && prev < mark && now >= mark) ding(0.25);
        }
    }, 100);
    return () => {
      clock.current.offset += performance.now() - clock.current.base;
      window.clearInterval(id);
    };
  }, [paused, finished, plan, settings.sounds]);

  const end = async () => {
    const wasPaused = paused;
    setPaused(true);
    const ok = await dialog.confirm({
      title: 'End the session?',
      message: 'The stretches you finished are saved to your history.',
      confirmLabel: 'End session',
      cancelLabel: 'Keep going',
      danger: true,
    });
    if (!ok) {
      setPaused(wasPaused);
      return;
    }
    stopSpeech();
    logRef.current(lastT.current, true);
  };

  // "End" on the Session in progress bar: open the end-session question straight away.
  useEffect(() => {
    if (endNow) void end();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const at = mobilityAt(plan, t);
  const seg = at.segment;
  const stretch = seg ? STRETCH_BY_ID[seg.stretchId] : undefined;
  const item = seg ? routine.items[seg.item] : undefined;
  const done = stretchesDone(plan, t);
  const kind = seg?.kind ?? 'stretch';
  const upcoming = kind !== 'stretch';
  const nextSeg = plan.segments.slice(at.index + 1).find((s) => s.kind === 'stretch' && s.item !== seg?.item);
  const nextStretch = nextSeg ? STRETCH_BY_ID[nextSeg.stretchId] : undefined;

  // Training music while stretching, backed off while getting into the next one, silent when paused.
  useEffect(() => {
    setMusicScene(finished ? 'calm' : paused ? 'off' : kind === 'stretch' ? 'fight' : 'fight-rest');
  }, [finished, paused, kind]);

  const pill = (
    <span className="pill">
      {kind === 'prep'
        ? 'Get ready'
        : kind === 'switch'
          ? 'Switch'
          : kind === 'next'
            ? 'Next up'
            : `Stretch ${Math.min(done + 1, plan.count)} / ${plan.count}`}
    </span>
  );

  return (
    <div className={`session is-mobility mob-kind-${kind} ${paused ? 'is-paused' : ''}`}>
      <div className="session-inner">
        <DrillRing total={plan.count} completed={done} progress={mobilityProgress(plan, t)} label={`${plan.count - done} left`} active={false}>
          {paused ? <span className="pill warn">Paused</span> : pill}
          <div className="clock" aria-live="off">
            {formatClock(at.remaining)}
          </div>
        </DrillRing>

        <div className="callout-area mob-area" aria-live="assertive">
          {stretch && (
            <>
              {kind === 'switch' ? (
                <div className="callout mob-switch">Switch sides</div>
              ) : (
                <>
                  {upcoming && <div className="next-label">{kind === 'prep' ? 'First up' : 'Next up'}</div>}
                  <div className={`callout mob-name ${upcoming ? 'next' : ''}`}>{stretch.name}</div>
                </>
              )}
              {settings.stretchView === 'animation' || stretch.noArt ? (
                <StretchFigure id={stretch.id} flip={seg?.side === 'right'} playing={!paused} className="mob-figure" />
              ) : (
                <StretchImage id={stretch.id} name={stretch.name} flip={seg?.side === 'right'} className="mob-picture" />
              )}
              <div className="mob-meta">
                {seg?.side && <span className="tag mob-side">{sideLabel(seg.side)}</span>}
                <span className="tag">{stretch.type === 'static' ? 'Hold' : 'Keep moving'}</span>
                {item && (
                  <span className="muted small">
                    {item.sec}s{stretch.perSide ? ' each side' : ''}
                  </span>
                )}
              </div>
              <ul className="mob-cues">
                {stretch.cues.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
              {kind === 'stretch' && nextStretch && <div className="muted small mob-next">Next: {nextStretch.name}</div>}
            </>
          )}
        </div>

        <MusicLine paused={paused} />
        <div className="row center session-controls">
          <button className="btn big primary" onClick={() => setPaused((p) => !p)}>
            <Icon name={paused ? 'play' : 'pause'} />
            {paused ? 'Resume' : 'Pause'}
          </button>
          <MusicToggle className="big" />
          <button className="btn big" onClick={() => void end()}>
            <Icon name="stop" />
            End
          </button>
        </div>
      </div>
    </div>
  );
}
