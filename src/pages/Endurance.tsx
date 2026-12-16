import { holdUpdates } from '../lib/appUpdate';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import DrillRing from '../components/DrillRing';
import MusicToggle from '../components/MusicToggle';
import SessionTotal from '../components/SessionTotal';
import type { FinishedSummary } from '../components/FinishedCard';
import { useDialog } from '../components/Dialog';
import { MusicLine } from '../components/NowPlaying';
import { ACTIVITIES, ENDURANCE_BY_ID, ENDURANCE_SESSIONS, PACES, type EnduranceSession, type Pace } from '../data/endurance';
import { PRESET_COMBOS, calloutDisplay, type Combo } from '../data/combos';
import { ENDURANCE_PHRASES as EP, PHRASES, minutesDonePhrase, roundPhrase, MINUTE_CHECKINS } from '../data/phrases';
import { bell, clap, comboSpeech, ding, ensureAudioContext, preloadVoice, requestWakeLock, speak, stopSpeech, unlockAudio } from '../lib/audio';
import { primeTrainingMusic, setMusicScene, setVoiceRoom } from '../lib/music';
import {
  blocksDone,
  buildEndurancePlan,
  enduranceAt,
  enduranceEventsBetween,
  enduranceProgress,
  enduranceSeconds,
  paceAt,
  workDone,
} from '../lib/endurance';
import { formatClock } from '../lib/sessionEngine';
import { sessionId } from '../lib/stats';
import { useSessionGuard } from '../lib/useSessionGuard';
import { useStore } from '../lib/store';
import TimeEditor, { type TimeRow } from '../components/TimeEditor';
import { isCustom, sessionDefaults, withSessionTimes } from '../lib/customTimes';
import { clearActiveSession, loadActiveSession, saveActiveSession } from '../lib/activeSession';
import { enduranceWorkoutId } from '../lib/planWorkout';

/** Combos called while shadowboxing: short beginner ones you can keep throwing for minutes. */
const ENDURANCE_COMBOS: Combo[] = PRESET_COMBOS.filter((c) => c.level === 'beginner' && c.items.length <= 4);
const COMBO_BY_ID: Record<string, Combo> = Object.fromEntries(ENDURANCE_COMBOS.map((c) => [c.id, c]));
/** Everything the coach says in an endurance session. */
const ENDURANCE_VOICE = [
  PHRASES.getReady,
  PHRASES.firstUp,
  PHRASES.go,
  PHRASES.restBreathe,
  ...Object.values(EP),
  ...Object.values(ACTIVITIES).map((a) => a.name),
  ...MINUTE_CHECKINS.map(minutesDonePhrase),
  ...Array.from({ length: 10 }, (_, i) => roundPhrase(i + 1)),
  ...ENDURANCE_COMBOS.map((c) => c.name),
];
const PACE_PHRASE: Record<Pace, string> = {
  easy: EP.easy,
  moderate: EP.moderate,
  hard: EP.hard,
};

const fmtLength = (sec: number) => `${Math.round(sec / 60)} min`;

/** What a session is made of, e.g. "5 rounds · 3 min work · 1 min rest". */
function sessionShape(s: EnduranceSession): string {
  const work = s.blocks.filter((b) => b.kind === 'work');
  const acts = [...new Set(work.map((b) => (b.kind === 'work' ? ACTIVITIES[b.activity].name : '')))];
  return `${work.length === 1 ? 'Non-stop' : `${work.length} rounds`} · ${acts.join(', ')}`;
}

/**
 * The session's parts as rows to edit, numbered when there's more than one to do. Repeated rounds are one group:
 * how many, then the time of each round and of the rest between.
 */
function timeRows(s: EnduranceSession): TimeRow[] {
  const parts = s.parts ?? s.blocks;
  const numbered = parts.filter((p) => p.kind !== 'rest').length > 1;
  let n = 0;
  return parts.flatMap((p): TimeRow[] => {
    if (p.kind === 'rest') return [{ label: 'Rest', rest: true }];
    const label = `${numbered ? `${++n}. ` : ''}${ACTIVITIES[p.activity].name}`;
    if (p.kind === 'work') return [{ label }];
    return [
      { label, count: true },
      { label: 'Each round', sub: true },
      { label: 'Rest between', rest: true, sub: true },
    ];
  });
}

/** Endurance: pick a session. */
export function EnduranceHome() {
  const canStart = useSessionGuard();
  const navigate = useNavigate();
  // Start downloading the coach's clips now, so the first session doesn't fall back to the device voice.
  useEffect(() => {
    ensureAudioContext();
    void preloadVoice(ENDURANCE_VOICE);
  }, []);
  const { data, update } = useStore();
  const saved = data.settings.enduranceTimes;
  const setTimes = (id: string, times: number[] | null) =>
    update((d) => {
      const next = { ...d.settings.enduranceTimes };
      if (times) next[id] = times;
      else delete next[id];
      return { ...d, settings: { ...d.settings, enduranceTimes: next } };
    });
  const start = (s: EnduranceSession) => {
    if (!canStart()) return;
    unlockAudio();
    primeTrainingMusic();
    navigate('/train/endurance/session', { state: { sessionId: s.id } });
  };
  return (
    <div className="page">
      <Link to="/train" className="back">
        ← Train
      </Link>
      <h1>Endurance</h1>
      <p className="muted">
        Long, steady work to build your gas tank. The coach calls the pace and checks in every five minutes.
      </p>
      <section className="card pace-guide" aria-label="Pace guide">
        <div className="pace-guide-head small muted">Pace · check it with the talk test</div>
        <div className="pace-guide-bar" aria-hidden="true">
          {(Object.keys(PACES) as Pace[]).map((p) => (
            <span key={p} className={`pace-${p}`} />
          ))}
        </div>
        <div className="pace-guide-cols">
          {(Object.keys(PACES) as Pace[]).map((p) => (
            <div key={p} className={`pace-guide-col pace-${p}`}>
              <b>
                <span className="pace-meter" aria-hidden="true">
                  {[1, 2, 3].map((i) => (
                    <i key={i} className={i <= PACES[p].level ? 'on' : ''} />
                  ))}
                </span>
                {PACES[p].name}
              </b>
              <span className="small muted">{PACES[p].talk}</span>
            </div>
          ))}
        </div>
      </section>
      <ul className="list mob-routines">
        {ENDURANCE_SESSIONS.map((base) => {
          const defaults = sessionDefaults(base);
          const times = saved[base.id]?.length === defaults.length ? saved[base.id] : defaults;
          const s = withSessionTimes(base, times);
          const custom = isCustom(times, defaults);
          const empty = !s.blocks.some((b) => b.kind === 'work');
          return (
            <li key={base.id} className="card mob-routine end-session">
              <div className="mob-routine-head">
                <div>
                  <b className="mob-routine-name">{base.name}</b>
                  <span className="muted small">
                    {empty ? '0 min' : `${fmtLength(enduranceSeconds(s))} · ${sessionShape(s)}`}
                    {custom ? ' · your times' : ''}
                  </span>
                </div>
                <button className="btn primary" disabled={empty} onClick={() => start(base)}>
                  <Icon name="play" size={16} />
                  Start
                </button>
              </div>
              <p className="small mob-routine-blurb">{base.blurb}</p>
              <details className="mob-routine-list">
                <summary className="small">What’s in it · times</summary>
                <TimeEditor
                  rows={timeRows(base)}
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
 * Endurance session screen: a new session (its id in the navigation state), or the saved one picked up where it
 * stopped (a refresh, the app closed by accident, or the "Session in progress" bar).
 */
export function EnduranceSessionPage() {
  const location = useLocation();
  const { data } = useStore();
  const [start] = useState(() => {
    const st = location.state as { sessionId?: string; planId?: string; endNow?: boolean } | null;
    const saved = loadActiveSession();
    const stored = saved?.kind === 'endurance' ? saved : null;
    const base = ENDURANCE_BY_ID[st?.sessionId ?? ''];
    if (base && !(stored && stored.key === location.key))
      return {
        session: withSessionTimes(base, data.settings.enduranceTimes[base.id]),
        presetId: base.id,
        planId: st?.planId,
        seed: Date.now(),
        sessionKey: location.key,
      };
    if (stored)
      return {
        session: stored.session,
        presetId: stored.presetId,
        planId: stored.planId,
        seed: stored.seed,
        sessionKey: stored.key,
        resume: { elapsed: stored.elapsed, calls: stored.calls },
        endNow: !!st?.endNow,
      };
    return null;
  });
  if (!start || !start.session.blocks.some((b) => b.kind === 'work')) return <Navigate to="/train/endurance" replace />;
  return <EnduranceRunner {...start} />;
}

const EFFORT_LABELS: Record<number, string> = {
  1: 'Very easy',
  3: 'Easy',
  5: 'Moderate',
  7: 'Hard',
  9: 'Very hard',
  10: 'Max',
};

function EnduranceRunner({
  session,
  presetId,
  planId,
  seed,
  sessionKey,
  resume,
  endNow,
}: {
  session: EnduranceSession;
  /** The preset session it came from, and the plan it was started from (both logged, to tick the plan's day). */
  presetId?: string;
  planId?: string;
  seed: number;
  sessionKey: string;
  resume?: { elapsed: number; calls: number };
  endNow?: boolean;
}) {
  const { data, update } = useStore();
  const settings = data.settings;
  const navigate = useNavigate();
  const dialog = useDialog();
  const plan = useMemo(
    () =>
      buildEndurancePlan(
        session,
        ENDURANCE_COMBOS.map((c) => c.id),
        seed,
      ),
    [session, seed],
  );

  const [t, setT] = useState(resume?.elapsed ?? 0);
  // A resumed session waits for a tap (browsers also need one before they play sound again).
  const [paused, setPaused] = useState(!!resume);
  /** Set once the session is over (finished or ended): asking how hard it was. */
  const [rating, setRating] = useState<{
    elapsed: number;
    early: boolean;
  } | null>(null);
  const [call, setCall] = useState<Combo | null>(null);
  const clock = useRef({ base: performance.now(), offset: resume?.elapsed ?? 0 });
  const lastT = useRef(resume?.elapsed ?? 0);
  const lastIndex = useRef(-2);
  const calls = useRef(resume?.calls ?? 0);
  const spokeAt = useRef(-1e9);
  const logged = useRef(false);

  // Keep the session on this device while it runs, so closing the app by accident doesn't lose it.
  const persist = () => {
    if (logged.current) return;
    saveActiveSession({ kind: 'endurance', key: sessionKey, session, presetId, planId, seed, elapsed: Math.min(lastT.current, plan.total), calls: calls.current });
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

  useEffect(() => {
    ensureAudioContext(); // may not exist yet when the session is restored after closing the app
    void preloadVoice(ENDURANCE_VOICE);
  }, []);

  // Training music, dipped while the coach speaks; the screen stays on.
  useEffect(() => {
    setVoiceRoom('dip');
    let lock: { release: () => void } | null = null;
    void requestWakeLock().then((l) => (lock = l));
    const releaseUpdates = holdUpdates();
    return () => {
      lock?.release();
      releaseUpdates();
      if (!logged.current) stopSpeech();
    };
  }, []);

  const log = (elapsed: number, early: boolean, effort: number | null) => {
    if (logged.current) return;
    logged.current = true;
    clearActiveSession();
    const done = blocksDone(plan, elapsed);
    const worked = workDone(plan, elapsed);
    const seconds = Math.round(Math.min(elapsed, plan.total) / 1000);
    // Saved once any work is done (not if ended during the get-ready countdown).
    if (done > 0 || worked >= 1000) {
      const finishedAt = Date.now();
      const rests = session.blocks.filter((b) => b.kind === 'rest');
      update((d) => ({
        ...d,
        history: [
          {
            id: sessionId(seed, finishedAt),
            date: new Date(finishedAt).toISOString(),
            mode: 'endurance' as const,
            rounds: plan.workCount,
            completedRounds: done,
            roundSec: Math.round(plan.workMs / 1000 / Math.max(1, plan.workCount)),
            restSec: rests.length ? Math.round(rests.reduce((a, b) => a + b.sec, 0) / rests.length) : 0,
            callouts: calls.current,
            combos: [session.name],
            durationSec: seconds,
            ...(effort ? { effort } : {}),
            ...(presetId ? { workoutId: enduranceWorkoutId(presetId) } : {}),
            ...(planId ? { planId } : {}),
          },
          ...d.history,
        ].slice(0, 500),
      }));
    }
    const summary: FinishedSummary = {
      early,
      drill: false,
      endurance: session.name,
      completed: done,
      blocks: plan.workCount,
      callouts: calls.current,
      seconds,
      ...(planId ? { planId } : {}),
    };
    navigate(early ? '/history' : '/train/done', {
      replace: true,
      state: { finished: summary },
    });
  };

  // Main clock: bells, the coach's pace calls and check-ins, and combo calls while shadowboxing.
  useEffect(() => {
    if (paused || rating) return;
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
      const at = enduranceAt(plan, now);
      const announce = (text: string | string[]) => {
        spokeAt.current = now;
        sayRef.current(text);
      };

      if (at.index !== lastIndex.current) {
        lastIndex.current = at.index;
        const seg = at.segment;
        setCall(null);
        if (!seg) {
          if (settings.sounds) bell(3);
          announce(EP.done);
          setRating({ elapsed: plan.total, early: false });
          return;
        }
        if (seg.kind === 'prep') {
          announce([PHRASES.getReady, PHRASES.firstUp, seg.activity ? ACTIVITIES[seg.activity].name : '']);
        } else if (seg.kind === 'rest') {
          if (settings.sounds) bell(2);
          if (seg.end - seg.start >= 30_000) window.setTimeout(() => sayRef.current(PHRASES.restBreathe), 1100);
        } else {
          if (settings.sounds) bell(1);
          // Long blocks: which round, what to do, and the pace. Short bursts: just go.
          if (seg.end - seg.start >= 60_000 && seg.activity) {
            const lead = plan.workCount > 1 ? [roundPhrase(seg.round)] : [];
            announce([...lead, ACTIVITIES[seg.activity].name, PACE_PHRASE[paceAt(seg, seg.start)]]);
          } else announce(PHRASES.go);
        }
        return;
      }

      const seg = at.segment;
      if (!seg) return;
      const evs = enduranceEventsBetween(plan, prev, now);
      const lastCall = [...evs].reverse().find((e) => e.type === 'call');
      for (const e of evs) {
        switch (e.type) {
          case 'pace':
            if (settings.sounds) ding(0.4);
            announce(PACE_PHRASE[e.pace]);
            break;
          case 'checkin':
            announce([minutesDonePhrase(e.minutes), EP.holdPace]);
            break;
          case 'last-minute':
            if (settings.sounds) clap();
            announce(EP.lastMinute);
            break;
          case 'call': {
            if (e !== lastCall) break; // after a throttled tab, only call the latest one
            const combo = COMBO_BY_ID[e.comboId];
            if (!combo) break;
            calls.current++;
            setCall(combo);
            // Don't talk over the coach: the combo is still on screen.
            if (now - spokeAt.current > 3500) sayRef.current(comboSpeech(combo.name, combo.items));
            break;
          }
        }
      }
      // Last 3 seconds of work: dings.
      if (seg.kind === 'work' && settings.sounds)
        for (const n of [3, 2, 1]) {
          const mark = seg.end - n * 1000;
          if (prev < mark && now >= mark) ding();
        }
    }, 100);
    return () => {
      clock.current.offset += performance.now() - clock.current.base;
      window.clearInterval(id);
    };
  }, [paused, rating, plan, settings.sounds]);

  // Resume is a tap: unlock audio in it, or a session restored after closing the app gets the device voice
  // instead of the recorded coach (phones only let a tap start web audio).
  const togglePause = () => {
    if (paused) unlockAudio();
    setPaused((p) => !p);
  };

  const end = async () => {
    const wasPaused = paused;
    setPaused(true);
    const ok = await dialog.confirm({
      title: 'End the session?',
      message: 'The work you did is saved to your history.',
      confirmLabel: 'End session',
      cancelLabel: 'Keep going',
      danger: true,
    });
    if (!ok) {
      setPaused(wasPaused);
      return;
    }
    stopSpeech();
    const elapsed = lastT.current;
    // Nothing worth rating yet: straight out.
    if (blocksDone(plan, elapsed) === 0 && workDone(plan, elapsed) < 1000) log(elapsed, true, null);
    else setRating({ elapsed, early: true });
  };

  // "End" on the Session in progress bar: open the end-session question straight away.
  useEffect(() => {
    if (endNow) void end();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const at = enduranceAt(plan, rating ? rating.elapsed : t);
  const seg = at.segment;
  const kind = seg?.kind ?? 'work';
  const activity = seg?.activity ? ACTIVITIES[seg.activity] : undefined;
  const pace = seg?.kind === 'work' ? paceAt(seg, t) : null;
  const done = blocksDone(plan, t);
  const nextWork = plan.segments.slice(at.index + 1).find((s) => s.kind === 'work');
  const nextPace = seg?.pace?.find((p) => p.at > t);

  // Training music while working, backed off in the rests, silent when paused.
  useEffect(() => {
    setMusicScene(rating ? 'calm' : paused ? 'off' : kind === 'work' ? 'fight' : 'fight-rest');
  }, [rating, paused, kind]);

  // Last 9 seconds of a work block of 15 s or more: the whole screen counts down.
  const finalSec =
    !rating && kind === 'work' && seg && seg.end - seg.start >= 15_000 && at.remaining > 0 && at.remaining <= 9000
      ? Math.ceil(at.remaining / 1000)
      : null;

  const pill = (
    <span className="pill">
      {kind === 'prep' ? 'Get ready' : kind === 'rest' ? 'Rest' : plan.workCount > 1 ? `Round ${seg?.round} / ${plan.workCount}` : 'Work'}
    </span>
  );

  if (rating)
    return (
      <div className="session is-endurance end-rating-screen">
        <div className="session-inner end-rating">
          <h1>{rating.early ? 'Session ended' : 'Done!'}</h1>
          <p className="muted">
            {session.name} · {formatClock(Math.min(rating.elapsed, plan.total))}
          </p>
          <h2>How hard was that?</h2>
          <div className="end-effort" role="group" aria-label="Effort, 1 to 10">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <button key={n} className={`btn end-effort-btn effort-${n}`} onClick={() => log(rating.elapsed, rating.early, n)}>
                <b>{n}</b>
                {EFFORT_LABELS[n] && <small>{EFFORT_LABELS[n]}</small>}
              </button>
            ))}
          </div>
          <button className="btn" onClick={() => log(rating.elapsed, rating.early, null)}>
            Skip
          </button>
        </div>
      </div>
    );

  return (
    <div className={`session is-endurance kind-${kind} ${pace ? `pace-${pace}` : ''} ${paused ? 'is-paused' : ''}`}>
      {finalSec !== null && (
        <div className={`final-count ${finalSec <= 3 ? 'last' : ''}`} aria-hidden="true">
          <span key={finalSec}>{finalSec}</span>
        </div>
      )}
      <div className="session-inner">
        <DrillRing
          total={plan.workCount}
          completed={done}
          progress={enduranceProgress(plan, t)}
          label=""
          active={false}
        >
          {paused ? <span className="pill warn">Paused</span> : pill}
          <div className="clock" aria-live="off">
            {formatClock(at.remaining)}
          </div>
          <SessionTotal t={t} total={plan.total} />
        </DrillRing>

        <div className="callout-area end-area" aria-live="assertive">
          {kind === 'rest' ? (
            <>
              <div className="callout">Rest</div>
              {nextWork?.activity && (
                <div className="muted end-next">
                  Next: {plan.workCount > 1 ? `round ${nextWork.round} · ` : ''}
                  {ACTIVITIES[nextWork.activity].name}
                </div>
              )}
            </>
          ) : (
            activity && (
              <>
                {kind === 'prep' && <div className="next-label">First up</div>}
                <div className={`callout end-activity ${kind === 'prep' ? 'next' : ''}`}>{activity.name}</div>
                {pace && (
                  <div className="end-pace">
                    <span className={`tag end-pace-tag pace-${pace}`}>{PACES[pace].name} pace</span>
                    <span className="small">{PACES[pace].hint}</span>
                  </div>
                )}
                {kind === 'work' && call ? (
                  <div className="end-call" key={calls.current}>
                    <div className="end-call-name">{call.name}</div>
                    <div className="callout end-call-strikes">{calloutDisplay(call.items, call.style)}</div>
                  </div>
                ) : (
                  <ul className="mob-cues">
                    {activity.cues.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                )}
                {kind === 'work' && nextPace && (
                  <div className="muted small end-next">
                    {PACES[nextPace.pace].name} pace in {formatClock(nextPace.at - t)}
                  </div>
                )}
              </>
            )
          )}
        </div>

        <MusicLine paused={paused} />
        <div className="row center session-controls">
          <button className="btn big primary" onClick={togglePause}>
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
