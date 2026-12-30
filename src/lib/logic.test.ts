import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, buildPlan, eventsBetween, finisherSeconds, finisherSpec, stateAt, withLimits, type SessionConfig } from './sessionEngine';
import { DEFAULT_SETTINGS, emptyData, parseData, serializeData } from './storage';
import { filterSessions, learnedStrike, sessionId, sessionTimeRange, sessionTimes, sessionType, streakDays } from './stats';
import { calloutTokens, PRESET_COMBOS, searchCombos } from '../data/combos';
import { STRIKES, TECHNIQUES, TECH_BY_ID, youtubeId } from '../data/techniques';
import { solve, withGuard } from './pose';
import { pathPose } from './motion';

const pool = [
  { id: 'a', items: ['jab', 'cross'] },
  { id: 'b', items: ['jab', 'cross', 'rear-kick'] },
];
const cfg: SessionConfig = { ...DEFAULT_CONFIG, mode: 'rounds', rounds: 2, roundSec: 30, restSec: 10, prepSec: 5 };

describe('sessionEngine', () => {
  const plan = buildPlan(cfg, pool, 42);

  it('lays out prep, rounds and rests back to back', () => {
    expect(plan.segments.map((s) => s.kind)).toEqual(['prep', 'round', 'rest', 'round']);
    expect(plan.total).toBe(5000 + 30000 + 10000 + 30000);
    for (let i = 1; i < plan.segments.length; i++) expect(plan.segments[i].start).toBe(plan.segments[i - 1].end);
  });

  it('only calls combos inside rounds, never in rest', () => {
    const callouts = plan.events.filter((e) => e.type === 'callout');
    expect(callouts.length).toBeGreaterThan(4);
    for (const c of callouts) expect(stateAt(plan, c.at).segment?.kind).toBe('round');
  });

  it('emits bells, the 10s warning and done', () => {
    const types = plan.events.map((e) => e.type);
    expect(types.filter((t) => t === 'round-start')).toHaveLength(2);
    expect(types.filter((t) => t === 'round-end')).toHaveLength(2);
    expect(types.filter((t) => t === 'warning')).toHaveLength(2);
    expect(types[types.length - 1]).toBe('done');
  });

  it('counts 3, 2, 1 into each round and dings its last 3 seconds, like a drill', () => {
    // 5 s get-ready: 2, 1, Go (3 would land over "Get ready"); 10 s rest: 3, 2, 1, Go.
    const into = (r: number) => plan.events.filter((e) => e.type === 'count' && e.round === r).map((e) => (e.type === 'count' ? e.n : -1));
    expect(into(1)).toEqual([2, 1, 0]);
    expect(into(2)).toEqual([3, 2, 1, 0]);
    for (const seg of plan.segments.filter((x) => x.kind === 'round')) {
      const es = plan.events.filter((e) => e.type === 'ending' && e.round === seg.round);
      expect(es.map((e) => seg.end - e.at)).toEqual([3000, 2000, 1000]);
    }
  });

  it('is deterministic for a seed and reports state over time', () => {
    expect(buildPlan(cfg, pool, 42)).toEqual(plan);
    expect(stateAt(plan, 1000).segment?.kind).toBe('prep');
    expect(stateAt(plan, 6000).remaining).toBe(29000);
    expect(stateAt(plan, 36000).segment?.kind).toBe('rest');
    expect(stateAt(plan, plan.total).done).toBe(true);
  });

  it('eventsBetween covers every event exactly once across ticks', () => {
    let seen = 0;
    for (let t = 0; t < plan.total + 1000; t += 137) seen += eventsBetween(plan, t, t + 137).length;
    expect(seen).toBe(plan.events.length);
  });

  it('keeps the freestyle window clear of callouts', () => {
    const p = buildPlan({ ...cfg, freestyleSec: 10 }, pool, 1);
    const round1 = p.segments.find((s) => s.kind === 'round')!;
    const late = p.events.filter((e) => e.type === 'callout' && e.at > round1.end - 10000 && e.at < round1.end);
    expect(late).toHaveLength(0);
    expect(p.events.some((e) => e.type === 'freestyle')).toBe(true);
  });

  it('sequential order cycles through the pool', () => {
    const p = buildPlan({ ...cfg, order: 'sequential' }, pool, 1);
    const ids = p.events.flatMap((e) => (e.type === 'callout' ? [e.comboId] : []));
    expect(ids.slice(0, 4)).toEqual(['a', 'b', 'a', 'b']);
  });
});

describe('finisher', () => {
  const fin: SessionConfig = { ...cfg, finisher: { format: 'tabata', comboId: 'b' } };
  const plan = buildPlan(fin, pool, 42);
  const finSegs = plan.segments.filter((s) => s.finisher);

  it('adds a 20 s announcing rest, then 8 sets of 20 s with 10 s rests, after the last round', () => {
    expect(finisherSeconds(fin)).toBe(20 + 8 * 20 + 7 * 10);
    expect(plan.total).toBe(buildPlan(cfg, pool, 42).total + finisherSeconds(fin) * 1000);
    expect(finSegs[0]).toMatchObject({ kind: 'rest', round: 0, comboId: 'b' });
    expect(finSegs.filter((s) => s.kind === 'finisher').map((s) => s.end - s.start)).toEqual(Array(8).fill(20000));
    expect(finSegs.filter((s) => s.kind === 'rest' && s.round > 0).map((s) => s.end - s.start)).toEqual(Array(7).fill(10000));
    for (let i = 1; i < plan.segments.length; i++) expect(plan.segments[i].start).toBe(plan.segments[i - 1].end);
  });

  it('announces it, counts 3, 2, 1 into every set and ends with done', () => {
    expect(plan.events.filter((e) => e.type === 'finisher-next')).toHaveLength(1);
    const starts = plan.events.filter((e) => e.type === 'finisher-start');
    expect(starts).toHaveLength(8);
    for (const st of starts) {
      const counts = plan.events.filter((e) => e.type === 'count' && e.finisher && e.at <= st.at && e.at >= st.at - 3000);
      expect(counts.map((e) => (e.type === 'count' ? e.n : -1))).toEqual([3, 2, 1, 0]);
    }
    const ends = plan.events.filter((e) => e.type === 'finisher-end');
    expect(ends.map((e) => (e.type === 'finisher-end' ? e.last : null))).toEqual([...Array(7).fill(false), true]);
    expect(plan.events[plan.events.length - 1]).toEqual({ type: 'done', at: plan.total });
    // No combos are called during the finisher, and drill progress ignores it.
    expect(plan.events.filter((e) => e.type === 'callout' && e.at >= finSegs[0].start)).toHaveLength(0);
  });

  it('works after a drill and counts toward a workout\'s length', () => {
    const d: SessionConfig = { ...DEFAULT_CONFIG, mode: 'drill', drillCount: 2, finisher: { format: 'burnout', comboId: 'a' } };
    const p = buildPlan(d, pool, 1);
    expect(p.segments.filter((s) => s.kind === 'round')).toHaveLength(2);
    expect(p.segments.filter((s) => s.kind === 'finisher')).toHaveLength(4);
    expect(drillProgress(p, p.total - 1).total).toBe(2);
    expect(workoutSeconds(d) * 1000).toBe(p.total);
  });

  it('takes custom all-out time, rest and sets, and no rest runs the sets back to back', () => {
    const c: SessionConfig = { ...cfg, finisher: { format: 'custom', comboId: 'b', workSec: 40, restSec: 20, sets: 3 } };
    expect(finisherSpec(c.finisher)).toEqual({ label: '3 × 40s', workSec: 40, restSec: 20, sets: 3 });
    expect(finisherSeconds(c)).toBe(20 + 3 * 40 + 2 * 20);
    expect(workoutSummary({ id: 'w', name: 'x', config: c, pool: { kind: 'all', comboIds: [] } })).toContain('+ 3 × 40s finisher');
    const p = buildPlan(c, pool, 3);
    expect(p.segments.filter((s) => s.kind === 'finisher').map((s) => s.end - s.start)).toEqual([40000, 40000, 40000]);
    const noRest: SessionConfig = { ...cfg, finisher: { format: 'custom', comboId: 'b', workSec: 30, restSec: 0, sets: 2 } };
    const q = buildPlan(noRest, pool, 3);
    const sets = q.segments.filter((s) => s.kind === 'finisher');
    expect(sets[1].start).toBe(sets[0].end);
    expect(q.segments.some((s) => s.finisher && s.end === s.start)).toBe(false);
    // Out-of-range values are kept in range; older configs without timings use their preset's.
    expect(finisherSpec({ format: 'custom', comboId: 'b', workSec: 1, sets: 99 })).toMatchObject({ workSec: 5, sets: 20 });
    expect(finisherSpec({ format: 'burnout', comboId: 'b' })).toEqual({ label: 'Burnout', workSec: 30, restSec: 15, sets: 4 });
  });
});

describe('storage', () => {
  it('round-trips export/import', () => {
    const d = emptyData();
    d.combos.push({ id: 'x', name: 'Mine', items: ['jab', 'teep'], level: 'beginner', style: 'names' });
    d.learned.push('jab');
    d.videos.jab = 'https://youtu.be/abc';
    expect(parseData(JSON.parse(serializeData(d)))).toEqual(d);
  });

  it('rejects junk and drops malformed combos', () => {
    expect(() => parseData('nope')).toThrow();
    const out = parseData({ combos: [{ id: 1 }, { id: 'ok', name: 'Ok', items: ['jab'] }] });
    expect(out.combos.map((c) => c.id)).toEqual(['ok']);
    expect(out.settings.stance).toBe('orthodox');
  });
});

describe('combos & techniques', () => {
  it('builds number and name callouts', () => {
    expect(calloutTokens(['jab', 'cross', 'rear-kick'], 'numbers')).toEqual(['1', '2', 'Kick']);
    expect(calloutTokens(['jab', 'cross', 'rear-kick'], 'names')).toEqual(['Jab', 'Cross', 'Kick']);
  });

  it('every preset references real techniques', () => {
    for (const c of PRESET_COMBOS) for (const i of c.items) expect(TECH_BY_ID[i], `${c.id}:${i}`).toBeDefined();
  });

  it('every technique pose keeps a foot on the ground and the head up', () => {
    for (const t of TECHNIQUES)
      for (const ph of t.phases) {
        const s = solve(withGuard(ph.pose));
        const lowest = Math.max(s.lead.ankle.y, s.rear.ankle.y, s.lead.toe.y, s.rear.toe.y);
        expect(Math.abs(lowest), `${t.id}/${ph.label}`).toBeLessThan(1e-9);
        expect(s.head.y, `${t.id}/${ph.label}`).toBeLessThan(-80);
        expect(s.head.y - 12, `${t.id}/${ph.label} fits in viewBox`).toBeGreaterThan(-180);
      }
  });

  it('parses YouTube links', () => {
    expect(youtubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(youtubeId('https://youtu.be/dQw4w9WgXcQ?t=3')).toBe('dQw4w9WgXcQ');
    expect(youtubeId('https://youtube.com/shorts/abc123')).toBe('abc123');
    expect(youtubeId('https://vimeo.com/1')).toBeNull();
  });
});

describe('streak', () => {
  it('counts consecutive days', () => {
    const today = new Date(2026, 10, 21, 18);
    const d = (offset: number) => ({ date: new Date(2026, 10, 21 - offset, 9).toISOString() });
    expect(streakDays([d(0), d(1), d(2), d(4)], today)).toBe(3);
    expect(streakDays([d(1), d(2)], today)).toBe(2);
    expect(streakDays([d(3)], today)).toBe(0);
  });
});

import { practiceLaunch } from './useStartWorkout';
import { BeatTracker } from './beat';
import { clearAccountData, deleteSession, mergeAll, stampChanges, type ComboRow, type RemoteData } from './sync';
import { demoAddedAt } from './demoData';
import type { Combo } from '../data/combos';

describe('cloud sync', () => {
  const T1 = '2026-11-20T10:00:00.000Z';
  const T2 = '2026-11-21T10:00:00.000Z';
  const combo = (id: string, name: string, updatedAt?: string): Combo => ({ id, name, items: ['jab', 'cross'], level: 'beginner', style: 'numbers', ...(updatedAt ? { updatedAt } : {}) });
  const row = (id: string, name: string, updated_at: string, deleted = false): ComboRow => ({ id, name, items: ['jab'], level: 'beginner', style: 'numbers', deleted, updated_at });
  const empty: RemoteData = { combos: [], sessions: [], state: null };
  const withCombos = (combos: Combo[], extra: Partial<ReturnType<typeof emptyData>> = {}) => ({ ...emptyData(), combos, ...extra });

  it('stamps new and edited combos, tombstones deleted ones, and ignores no-op updates', () => {
    const a = withCombos([combo('a', 'A', T1), combo('b', 'B', T1)]);
    const edited = stampChanges(a, { ...a, combos: [{ ...a.combos[0], name: 'A2' }] }, T2);
    expect(edited.combos[0].updatedAt).toBe(T2);
    expect(edited.tombstones).toEqual({ b: T2 });
    expect(stampChanges(a, { ...a }, T2)).toEqual(a);
  });

  it('bumps the progress timestamp for synced settings but not for the device voice', () => {
    const a = emptyData();
    expect(stampChanges(a, { ...a, settings: { ...a.settings, voiceURI: 'x' } }, T2).stateUpdatedAt).toBeNull();
    expect(stampChanges(a, { ...a, settings: { ...a.settings, stance: 'southpaw' } }, T2).stateUpdatedAt).toBe(T2);
    expect(stampChanges(a, { ...a, learned: ['jab'] }, T2).stateUpdatedAt).toBe(T2);
  });

  it('uploads guest data on first sign-in', () => {
    const local = withCombos([combo('a', 'A')], {
      history: [{ id: 's1', date: T1, rounds: 3, completedRounds: 3, roundSec: 180, restSec: 60, callouts: 20, combos: ['A'], durationSec: 600 }],
      learned: ['jab'],
    });
    const { data, push } = mergeAll(local, empty, T2);
    expect(push.combos.map((r) => [r.id, r.deleted])).toEqual([['a', false]]);
    expect(push.sessions.map((s) => s.id)).toEqual(['s1']);
    expect(push.state?.learned).toEqual(['jab']);
    expect(data.combos[0].updatedAt).toBe(T2);
  });

  it('newest edit wins in both directions', () => {
    const remoteNewer = mergeAll(withCombos([combo('a', 'Local', T1)]), { ...empty, combos: [row('a', 'Remote', T2)] });
    expect(remoteNewer.data.combos[0].name).toBe('Remote');
    expect(remoteNewer.push.combos).toEqual([]);

    const localNewer = mergeAll(withCombos([combo('a', 'Local', T2)]), { ...empty, combos: [row('a', 'Remote', T1)] });
    expect(localNewer.data.combos[0].name).toBe('Local');
    expect(localNewer.push.combos[0]).toMatchObject({ id: 'a', name: 'Local', deleted: false, updated_at: T2 });
  });

  it('syncs deletions both ways', () => {
    const localDelete = mergeAll(withCombos([], { tombstones: { a: T2 } }), { ...empty, combos: [row('a', 'A', T1)] });
    expect(localDelete.data.combos).toEqual([]);
    expect(localDelete.push.combos[0]).toMatchObject({ id: 'a', deleted: true, updated_at: T2 });
    expect(localDelete.data.tombstones).toEqual({});

    const remoteDelete = mergeAll(withCombos([combo('a', 'A', T1)]), { ...empty, combos: [row('a', 'A', T2, true)] });
    expect(remoteDelete.data.combos).toEqual([]);
    expect(remoteDelete.push.combos).toEqual([]);
  });

  it('merges history from both sides without duplicates, newest first', () => {
    const s = (id: string, date: string) => ({ id, date, rounds: 1, completedRounds: 1, roundSec: 60, restSec: 10, callouts: 1, combos: [], durationSec: 70 });
    const local = { ...emptyData(), history: [s('l', T1), s('both', T1)] };
    const remote: RemoteData = {
      ...empty,
      sessions: [
        { id: 'r', date: T2, rounds: 1, completed_rounds: 1, round_sec: 60, rest_sec: 10, callouts: 1, combos: [], duration_sec: 70 },
        { id: 'both', date: T1, rounds: 1, completed_rounds: 1, round_sec: 60, rest_sec: 10, callouts: 1, combos: [], duration_sec: 70 },
      ],
    };
    const { data, push } = mergeAll(local, remote);
    expect(data.history.map((x) => x.id)).toEqual(['r', 'l', 'both']);
    expect(push.sessions.map((x) => x.id)).toEqual(['l']);
  });

  it('a "Clear history" on one device removes old sessions on every device', () => {
    const s = (id: string, date: string) => ({ id, date, rounds: 1, completedRounds: 1, roundSec: 60, restSec: 10, callouts: 1, combos: [], durationSec: 70 });
    const row = (id: string, date: string) => ({ id, date, rounds: 1, completed_rounds: 1, round_sec: 60, rest_sec: 10, callouts: 1, combos: [], duration_sec: 70 });
    const cleared = '2026-11-10T12:00:00.000Z';
    const before = '2026-11-09T08:00:00.000Z';
    const after = '2026-11-11T08:00:00.000Z';
    // Another device still has an old session and a new one; the account says history was cleared.
    const other = { ...emptyData(), history: [s('old', before), s('new', after)] };
    const remote: RemoteData = { ...empty, sessions: [row('old2', before)], state: { learned: [], videos: {}, settings: { historyClearedAt: cleared }, updated_at: cleared } };
    const { data, push } = mergeAll(other, remote);
    expect(data.history.map((x) => x.id)).toEqual(['new']); // old ones dropped locally…
    expect(push.sessions.map((x) => x.id)).toEqual(['new']); // …and not uploaded again
    // The device that cleared ignores any old session that was uploaded before the clear reached it.
    const mine = { ...emptyData(), settings: { ...emptyData().settings, historyClearedAt: cleared } };
    expect(mergeAll(mine, { ...empty, sessions: [row('old', before), row('new', after)] }).data.history.map((x) => x.id)).toEqual(['new']);
  });

  describe('deleting one session', () => {
    const s = (id: string) => ({ id, date: '2026-11-20T08:00:00.000Z', rounds: 1, completedRounds: 1, roundSec: 60, restSec: 10, callouts: 1, combos: [], durationSec: 70 });
    const row = (id: string) => ({ id, date: '2026-11-20T08:00:00.000Z', rounds: 1, completed_rounds: 1, round_sec: 60, rest_sec: 10, callouts: 1, combos: [], duration_sec: 70 });
    const state = (deletedSessions: string[] | undefined, updated_at: string) => ({
      learned: ['jab'],
      videos: {},
      settings: { stance: 'southpaw' as const, ...(deletedSessions ? { deletedSessions } : {}) },
      updated_at,
    });

    it('removes only that session and asks the account to drop it', () => {
      const d = deleteSession({ ...emptyData(), history: [s('a'), s('b')] }, 'a');
      expect(d.history.map((x) => x.id)).toEqual(['b']);
      const { data, push } = mergeAll(d, { ...empty, sessions: [row('a'), row('b')] });
      expect(data.history.map((x) => x.id)).toEqual(['b']);
      expect(push.sessionDeletes).toEqual(['a']);
      expect(push.state?.settings.deletedSessions).toEqual(['a']);
    });

    it('stays deleted on a device that still has it, and is not uploaded again', () => {
      const other = { ...emptyData(), history: [s('a'), s('b')] };
      const { data, push } = mergeAll(other, { ...empty, sessions: [row('b')], state: state(['a'], T1) });
      expect(data.history.map((x) => x.id)).toEqual(['b']);
      expect(data.settings.deletedSessions).toEqual(['a']);
      expect(push.sessions).toEqual([]);
    });

    it('survives when the account has newer settings from another device', () => {
      const d = { ...deleteSession({ ...emptyData(), history: [s('a')] }, 'a'), stateUpdatedAt: T1 };
      const { data, push } = mergeAll(d, { ...empty, sessions: [row('a')], state: state(undefined, T2) });
      expect(data.settings.stance).toBe('southpaw'); // the newer settings still win…
      expect(data.settings.deletedSessions).toEqual(['a']); // …without forgetting the delete
      expect(push.sessionDeletes).toEqual(['a']);
      expect(push.state).toMatchObject({ learned: ['jab'], settings: { stance: 'southpaw', deletedSessions: ['a'] }, updated_at: T2 });
    });

    it('merges deletes made on two devices', () => {
      const d = { ...deleteSession({ ...emptyData(), history: [s('a'), s('b'), s('c')] }, 'a'), stateUpdatedAt: T2 };
      const { data, push } = mergeAll(d, { ...empty, sessions: [row('a'), row('c')], state: state(['b'], T1) });
      expect(data.history.map((x) => x.id)).toEqual(['c']);
      expect([...(push.state?.settings.deletedSessions ?? [])].sort()).toEqual(['a', 'b']);
    });

    it('settles: nothing more to send once the account knows', () => {
      const d = { ...emptyData(), stateUpdatedAt: T1, settings: { ...emptyData().settings, deletedSessions: ['a'] } };
      const { push } = mergeAll(d, { ...empty, state: state(['a'], T1) });
      expect(push.state).toBeNull();
      expect(push.sessionDeletes).toEqual([]);
    });

    it('does not carry over to another account', () => {
      const d = deleteSession({ ...emptyData(), history: [s('a')] }, 'a');
      expect(clearAccountData(d).settings.deletedSessions).toEqual([]);
    });
  });

  it('sample sessions survive a clear made before they were added, but not a later one', () => {
    const s = (id: string, date: string) => ({ id, date, rounds: 1, completedRounds: 1, roundSec: 60, restSec: 10, callouts: 1, combos: [], durationSec: 70 });
    const day = '2026-10-01T08:00:00.000Z'; // back-dated sample session
    const addedAt = Date.parse('2026-11-22T11:00:00.000Z');
    const sample = s(`demo-${addedAt.toString(36)}-s-2026-10-01`, day);
    const withClear = (cleared: string) => ({ ...emptyData(), history: [sample], settings: { ...emptyData().settings, historyClearedAt: cleared } });
    // Cleared at 10:00, sample added at 11:00: it stays, and is uploaded.
    const earlier = mergeAll(withClear('2026-11-22T10:00:00.000Z'), empty);
    expect(earlier.data.history.map((x) => x.id)).toEqual([sample.id]);
    expect(earlier.push.sessions.map((x) => x.id)).toEqual([sample.id]);
    // Cleared at 12:00, after it was added: it goes, and isn't uploaded again.
    const later = mergeAll(withClear('2026-11-22T12:00:00.000Z'), empty);
    expect(later.data.history).toEqual([]);
    expect(later.push.sessions).toEqual([]);
    // A real session with a made-up "demo-" id but no add time is treated like any other.
    expect(demoAddedAt('demo-s-2026-10-01')).toBeNaN();
  });

  it('applies newer progress from the account but keeps this device’s voice', () => {
    const local = { ...emptyData(), learned: ['jab'], stateUpdatedAt: T1, settings: { ...emptyData().settings, voiceURI: 'my-voice' } };
    const { data, push } = mergeAll(local, { ...empty, state: { learned: ['teep'], videos: {}, settings: { stance: 'southpaw' }, updated_at: T2 } });
    expect(data.learned).toEqual(['teep']);
    expect(data.settings.stance).toBe('southpaw');
    expect(data.settings.voiceURI).toBe('my-voice');
    expect(push.state).toBeNull();
  });

  it('signing out removes account data but keeps device preferences', () => {
    const d = { ...withCombos([combo('a', 'A')]), learned: ['jab'], syncedUserId: 'u1', settings: { ...emptyData().settings, stance: 'southpaw' as const } };
    const out = clearAccountData(d);
    expect(out.combos).toEqual([]);
    expect(out.learned).toEqual([]);
    expect(out.syncedUserId).toBeNull();
    expect(out.settings.stance).toBe('southpaw');
  });
});

describe('starter combo library', () => {
  it('has 114 combos across all three levels with unique ids and names', () => {
    expect(PRESET_COMBOS).toHaveLength(114);
    const count = (l: string) => PRESET_COMBOS.filter((c) => c.level === l).length;
    expect([count('beginner'), count('intermediate'), count('advanced')]).toEqual([42, 40, 32]);
    expect(new Set(PRESET_COMBOS.map((c) => c.id)).size).toBe(PRESET_COMBOS.length);
    expect(new Set(PRESET_COMBOS.map((c) => c.name.toLowerCase())).size).toBe(PRESET_COMBOS.length);
    expect(new Set(PRESET_COMBOS.map((c) => c.items.join(','))).size).toBe(PRESET_COMBOS.length);
  });

  it('only uses techniques that can be combo strikes', () => {
    for (const c of PRESET_COMBOS) for (const i of c.items) expect(TECH_BY_ID[i]?.strike, `${c.id}:${i}`).toBe(true);
  });

  it('can be searched by name, callout, strike and level', () => {
    const names = (q: string) => searchCombos(PRESET_COMBOS, q).map((c) => c.name);
    expect(names('  ')).toHaveLength(PRESET_COMBOS.length);
    expect(names('classic FOUR')).toEqual(['Classic Four', 'Teep Into Classic Four']);
    expect(names('jab switch kick')).toContain('Jab Cross Switch Kick');
    expect(names('1-2')).toContain('Jab Cross');
    expect(names('1-2')).not.toContain('Teep Kick');
    expect(searchCombos(PRESET_COMBOS, 'advanced teep').every((c) => c.level === 'advanced' && c.items.some((i) => i.includes('teep')))).toBe(true);
    expect(searchCombos(PRESET_COMBOS, 'essential').every((c) => c.essential)).toBe(true);
    expect(names('zzz')).toEqual([]);
  });

  it('keeps the original starter ids so saved selections still work', () => {
    for (const id of ['1-2', '1-1-2', '1-2-3-kick', 'clinch', 'lean-2-kick']) expect(PRESET_COMBOS.some((c) => c.id === `preset-${id}`)).toBe(true);
  });
});

import { drillOrder, drillProgress, mulberry32 } from './sessionEngine';

describe('combo drill mode', () => {
  const pool3 = [
    { id: 'a', items: ['jab', 'cross'] },
    { id: 'b', items: ['jab', 'cross', 'rear-kick'] },
    { id: 'c', items: ['teep'] },
  ];
  const drill: SessionConfig = { ...DEFAULT_CONFIG, mode: 'drill', drillSec: 30, drillRestSec: 10, drillCount: 3, prepSec: 5, order: 'sequential' };
  const plan = buildPlan(drill, pool3, 7);

  it('alternates work and rest blocks, with no rest after the last combo', () => {
    expect(plan.segments.map((s) => `${s.kind}:${s.comboId}`)).toEqual(['prep:a', 'round:a', 'rest:b', 'round:b', 'rest:c', 'round:c']);
    expect(plan.total).toBe(5000 + 3 * 30000 + 2 * 10000);
  });

  it('calls only the block’s own combo, repeatedly, inside the block', () => {
    for (const seg of plan.segments.filter((s) => s.kind === 'round')) {
      const calls = plan.events.filter((e) => e.type === 'callout' && e.at >= seg.start && e.at < seg.end);
      expect(calls.length).toBeGreaterThanOrEqual(5);
      for (const e of calls) expect(e.type === 'callout' && e.comboId).toBe(seg.comboId);
      expect(calls.map((e) => (e.type === 'callout' ? e.rep : 0))).toEqual(calls.map((_, i) => i + 1));
    }
    expect(plan.events.some((e) => e.type === 'callout' && stateAt(plan, e.at).segment?.kind !== 'round')).toBe(false);
  });

  it('announces each combo once: the first during prep, the rest during each rest', () => {
    const nexts = plan.events.filter((e) => e.type === 'next');
    expect(nexts.map((e) => (e.type === 'next' ? e.comboId : ''))).toEqual(['a', 'b', 'c']);
    expect(nexts.map((e) => stateAt(plan, e.at).segment?.kind)).toEqual(['prep', 'rest', 'rest']);
  });

  it('counts 3, 2, 1, Go into each combo block, never over the announcement', () => {
    const counts = (r: number) => plan.events.filter((e) => e.type === 'count' && e.round === r);
    for (const seg of plan.segments.filter((x) => x.kind === 'round')) {
      const cs = counts(seg.round);
      // "Go" exactly as the block starts; the numbers before it, one second apart.
      expect(cs.at(-1)).toMatchObject({ n: 0, at: seg.start });
      for (const e of cs.slice(0, -1)) expect(e.type === 'count' && seg.start - e.at).toBe((e as { n: number }).n * 1000);
      // Nothing counted during the work itself.
      expect(cs.every((e) => e.at <= seg.start)).toBe(true);
    }
    // 5 s get-ready: "3" would land 2 s in, over the "First up" announcement, so it's skipped.
    expect(counts(1).map((e) => (e.type === 'count' ? e.n : -1))).toEqual([2, 1, 0]);
    // 10 s rests: the full 3, 2, 1, Go.
    expect(counts(2).map((e) => (e.type === 'count' ? e.n : -1))).toEqual([3, 2, 1, 0]);
  });

  it('beeps 3, 2, 1 in the last seconds of each combo block', () => {
    for (const seg of plan.segments.filter((x) => x.kind === 'round')) {
      const es = plan.events.filter((e) => e.type === 'ending' && e.round === seg.round);
      expect(es.map((e) => seg.end - e.at)).toEqual([3000, 2000, 1000]);
    }
  });

  it('drills each combo for at least 15 s, even from an older 10 s setting', () => {
    expect(withLimits({ ...drill, drillSec: 10 }).drillSec).toBe(15);
    const p = buildPlan({ ...drill, drillSec: 10 }, pool3, 7);
    const work = p.segments.filter((x) => x.kind === 'round');
    expect(work.every((x) => x.end - x.start === 15000)).toBe(true);
  });

  it('with no prep or rest, announces each combo as its block starts', () => {
    const p = buildPlan({ ...drill, prepSec: 0, drillRestSec: 0 }, pool3, 7);
    const nexts = p.events.filter((e) => e.type === 'next');
    const starts = p.segments.filter((s) => s.kind === 'round');
    expect(nexts.map((e) => e.at)).toEqual(starts.map((s) => s.start));
    expect(nexts.map((e) => (e.type === 'next' ? e.comboId : ''))).toEqual(['a', 'b', 'c']);
  });

  it('random order uses every combo before repeating and never repeats back-to-back', () => {
    const order = drillOrder({ ...drill, order: 'random', drillCount: 9 }, pool3, mulberry32(3)).map((c) => c.id);
    expect(order).toHaveLength(9);
    for (let i = 0; i < 9; i += 3) expect(new Set(order.slice(i, i + 3)).size).toBe(3);
    for (let i = 1; i < 9; i++) expect(order[i]).not.toBe(order[i - 1]);
  });

  it('a single combo drills for one block with no rest', () => {
    const one = buildPlan({ ...drill, drillCount: 1 }, [pool3[1]], 1);
    expect(one.segments.map((s) => s.kind)).toEqual(['prep', 'round']);
    expect(one.events.filter((e) => e.type === 'next')).toHaveLength(1);
  });
});

import { addDays, completedDays, dayStatus, dueToday, planStats, planWeeks, resolvePool, workoutSeconds, workoutSummary, type TrainPlan, type Workout } from './plans';
import { mergeDocs } from './sync';
import { parsePlan, parseWorkout, type SessionLog } from './storage';

describe('training plans', () => {
  // 2026-11-02 is a Monday
  const plan: TrainPlan = {
    id: 'p1', name: '30 days', workoutId: 'w1', start: '2026-11-02', days: 30,
    weekdays: [1, 3, 5], reminder: { enabled: false, time: '18:00' }, marks: {},
  };
  const session = (day: string, extra: Partial<SessionLog> = {}): SessionLog => ({
    id: `s-${day}`, date: new Date(`${day}T10:00:00`).toISOString(), rounds: 1, completedRounds: 1,
    roundSec: 30, restSec: 10, callouts: 5, combos: [], durationSec: 60, workoutId: 'w1', ...extra,
  });

  it('marks training, rest, done, missed and upcoming days', () => {
    const history = [session('2026-11-02'), session('2026-11-07')]; // Mon done, Sat also counts
    const done = completedDays(plan, history);
    const today = '2026-11-06'; // Friday
    expect(dayStatus(plan, '2026-11-02', today, done)).toBe('done');
    expect(dayStatus(plan, '2026-11-03', today, done)).toBe('rest');
    expect(dayStatus(plan, '2026-11-04', today, done)).toBe('missed');
    expect(dayStatus(plan, '2026-11-06', today, done)).toBe('today');
    expect(dayStatus(plan, '2026-11-07', today, done)).toBe('done'); // any day counts toward the week
    expect(dayStatus(plan, '2026-11-09', today, done)).toBe('upcoming');
    expect(dayStatus(plan, '2026-11-01', today, done)).toBe('before');
    expect(dayStatus(plan, addDays(plan.start, 30), today, done)).toBe('after');
  });

  it('lets you train any day: a swapped day is moved, not missed, and extras are bonus', () => {
    // Mon/Wed/Fri plan. Trained Mon, Tue (instead of Wed), Fri, Sat.
    const history = ['2026-11-02', '2026-11-03', '2026-11-06', '2026-11-07'].map((d) => session(d));
    const done = completedDays(plan, history);
    const today = '2026-11-08';
    expect(dayStatus(plan, '2026-11-03', today, done)).toBe('done'); // Tuesday counts
    expect(dayStatus(plan, '2026-11-04', today, done)).toBe('moved'); // Wednesday made up
    expect(dayStatus(plan, '2026-11-07', today, done)).toBe('bonus'); // 4th session in a 3-session week
    const st = planStats(plan, history, today);
    expect(st.done).toBe(3);
    expect(st.missed).toBe(0);
    expect(st.streak).toBe(4);
  });

  it('only a session on a non-planned day makes up a skipped day', () => {
    // Mon/Wed/Fri plan. Skipped Mon, trained Wed: Wednesday's session is its own, so Monday stays missed.
    const done = completedDays(plan, [session('2026-11-04')]);
    expect(dayStatus(plan, '2026-11-02', '2026-11-05', done)).toBe('missed');
    // An extra session on Thursday then makes Monday up.
    const done2 = completedDays(plan, ['2026-11-04', '2026-11-05'].map((d) => session(d)));
    expect(dayStatus(plan, '2026-11-02', '2026-11-06', done2)).toBe('moved');
  });

  it('never moves a day in a plan that trains every day', () => {
    const daily = { ...plan, weekdays: [0, 1, 2, 3, 4, 5, 6] };
    const done = completedDays(daily, [session('2026-11-03')]);
    expect(dayStatus(daily, '2026-11-02', '2026-11-03', done)).toBe('missed');
    expect(planStats(daily, [session('2026-11-03')], '2026-11-03').missed).toBe(1);
  });

  it('shows training after the plan ends as extra, without changing its progress', () => {
    const end = addDays(plan.start, 29);
    const last = addDays(plan.start, 28); // Mon 30 Nov
    const after = addDays(end, 2);
    const today = addDays(end, 3);
    const history = [session(last), session(after)];
    const done = completedDays(plan, history);
    expect(dayStatus(plan, after, today, done)).toBe('bonus');
    expect(dayStatus(plan, addDays(end, 1), today, done)).toBe('after');
    expect(planStats(plan, history, today)).toEqual(planStats(plan, [session(last)], today));
    // A finished plan is not on today's list, even on a day you trained.
    expect(dueToday([plan], history, after)).toEqual([]);
  });

  it('counts progress and a streak that a pending today does not break', () => {
    const history = ['2026-11-02', '2026-11-04', '2026-11-06'].map((d) => session(d));
    const s = planStats(plan, history, '2026-11-09'); // Monday, not trained yet
    expect(s.trainingDays).toBe(13); // Mon/Wed/Fri across 30 days from a Monday
    expect(s.done).toBe(3);
    expect(s.missed).toBe(0);
    expect(s.streak).toBe(3);
    expect(s.dayNumber).toBe(8);
    expect(planStats(plan, history, '2026-11-12').streak).toBe(0); // missed Mon 9 & Wed 11
  });

  it('counts manual ticks and sessions started from the plan, ignores empty sessions', () => {
    const p = { ...plan, marks: { '2026-11-04': 'done' as const } };
    const done = completedDays(p, [session('2026-11-02', { workoutId: undefined, planId: 'p1' }), session('2026-11-06', { completedRounds: 0 })]);
    expect([...done].sort()).toEqual(['2026-11-02', '2026-11-04']);
  });

  it('lists what is due today', () => {
    expect(dueToday([plan], [], '2026-11-04').map((x) => x.status)).toEqual(['today']);
    expect(dueToday([plan], [], '2026-11-03')).toEqual([]);
    expect(dueToday([{ ...plan, archived: true }], [], '2026-11-04')).toEqual([]);
  });

  it('lays the plan out in Monday-first weeks', () => {
    const weeks = planWeeks({ ...plan, start: '2026-11-04', days: 10 }); // starts on a Wednesday
    expect(weeks[0]).toEqual([null, null, '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08']);
    expect(weeks.flat().filter(Boolean)).toHaveLength(10);
  });

  it('shows whole calendar months around the plan', async () => {
    const { planMonths } = await import('./plans');
    const months = planMonths({ ...plan, start: '2026-11-22', days: 30 }); // Nov 22 → Dec 21
    expect(months.map((m) => m.key)).toEqual(['2026-11-01', '2026-12-01']);
    expect(months[0].weeks.flat().filter(Boolean)).toHaveLength(30); // all of November
    expect(months[1].weeks.flat().filter(Boolean)).toHaveLength(31); // all of December
    expect(months[0].weeks[0].slice(0, 6)).toEqual([null, null, null, null, null, null]); // Nov 1 2026 is a Sunday
  });

  it('resolves workout pools and describes workouts', () => {
    const w: Workout = { id: 'w1', name: 'Kicks', config: { ...DEFAULT_CONFIG, mode: 'drill', drillCount: 4, drillSec: 30, drillRestSec: 15, prepSec: 5 }, pool: { kind: 'pick', comboIds: ['preset-teep-kick', 'preset-1-2'] } };
    expect(resolvePool(w.pool, PRESET_COMBOS, []).map((c) => c.id)).toEqual(['preset-teep-kick', 'preset-1-2']);
    expect(resolvePool({ kind: 'advanced', comboIds: [] }, PRESET_COMBOS, [])).toHaveLength(32);
    // Unticked combos are left out of a level pool, and survive a save/load round trip.
    const adv = resolvePool({ kind: 'advanced', comboIds: [] }, PRESET_COMBOS, []);
    const out = [adv[0].id, adv[1].id];
    expect(resolvePool({ kind: 'advanced', comboIds: [], excluded: out }, PRESET_COMBOS, []).map((c) => c.id)).not.toContain(out[0]);
    expect(resolvePool({ kind: 'advanced', comboIds: [], excluded: out }, PRESET_COMBOS, [])).toHaveLength(30);
    expect(parseWorkout({ id: 'w', name: 'x', config: {}, pool: { kind: 'advanced', comboIds: [], excluded: out } })?.pool.excluded).toEqual(out);
    expect(workoutSummary(w)).toBe('Drill · 4 combos × 30s, 15s rest · Total time 2:50');
  });

  it('validates stored workouts and plans', () => {
    expect(parseWorkout({ id: 'w', name: 'x', config: { mode: 'drill' }, pool: { kind: 'nope' } })?.pool.kind).toBe('all');
    expect(parsePlan({ id: 'p', workoutId: 'w', start: 'bad' })).toBeNull();
    const p = parsePlan({ id: 'p', workoutId: 'w', start: '2026-11-02', days: 9999, weekdays: [1, 1, 9], marks: { '2026-11-02': 'done', x: 'done' } });
    expect(p).toMatchObject({ days: 366, weekdays: [1], marks: { '2026-11-02': 'done' } });
  });

  it('syncs workouts/plans newest-wins, including deletions', () => {
    const T1 = '2026-11-20T10:00:00.000Z';
    const T2 = '2026-11-21T10:00:00.000Z';
    const local = [{ ...plan, name: 'local', updatedAt: T2 }];
    const remoteOlder = [{ id: 'p1', data: { ...plan, name: 'remote' }, deleted: false, updated_at: T1 }];
    const a = mergeDocs(local, {}, remoteOlder, parsePlan, T2);
    expect(a.list[0].name).toBe('local');
    expect(a.push).toHaveLength(1);

    const b = mergeDocs([{ ...plan, updatedAt: T1 }], {}, [{ id: 'p1', data: plan, deleted: true, updated_at: T2 }], parsePlan, T2);
    expect(b.list).toEqual([]);

    const c = mergeDocs([], { p1: T2 }, [{ id: 'p1', data: plan, deleted: false, updated_at: T1 }], parsePlan, T2);
    expect(c.push[0]).toMatchObject({ id: 'p1', deleted: true });
  });

  it('stamps workout/plan edits and deletions for sync', () => {
    const base = { ...emptyData(), plans: [{ ...plan, updatedAt: '2026-01-01T00:00:00.000Z' }] };
    const edited = stampChanges(base, { ...base, plans: [{ ...base.plans[0], name: 'renamed' }] }, '2026-11-21T00:00:00.000Z');
    expect(edited.plans[0].updatedAt).toBe('2026-11-21T00:00:00.000Z');
    const removed = stampChanges(base, { ...base, plans: [] }, '2026-11-21T00:00:00.000Z');
    expect(removed.docTombstones.plans).toEqual({ p1: '2026-11-21T00:00:00.000Z' });
  });
});

import { remindersDue } from './reminders';

describe('plan reminders', () => {
  const p: TrainPlan = {
    id: 'r1', name: 'Kicks', workoutId: 'w1', start: '2026-11-02', days: 30,
    weekdays: [1, 3, 5], reminder: { enabled: true, time: '18:00' }, marks: {},
  };
  const at = (day: string, hm: string) => new Date(`${day}T${hm}:00`);

  it('fires after the reminder time on an unfinished training day only', () => {
    expect(remindersDue([p], [], at('2026-11-04', '17:59'))).toEqual([]);
    expect(remindersDue([p], [], at('2026-11-04', '18:00')).map((x) => x.id)).toEqual(['r1']);
    expect(remindersDue([p], [], at('2026-11-05', '19:00'))).toEqual([]); // rest day
    expect(remindersDue([{ ...p, reminder: { enabled: false, time: '18:00' } }], [], at('2026-11-04', '19:00'))).toEqual([]);
    const doneToday = [{ id: 's', date: at('2026-11-04', '07:00').toISOString(), rounds: 1, completedRounds: 1, roundSec: 30, restSec: 10, callouts: 3, combos: [], durationSec: 40, planId: 'r1' }];
    expect(remindersDue([p], doneToday, at('2026-11-04', '19:00'))).toEqual([]);
  });
});

describe('music', () => {
  it('maps pentatonic degrees across octaves', async () => {
    const { degreeFreq } = await import('./music');
    expect(degreeFreq(0, 200)).toBeCloseTo(200);
    expect(degreeFreq(5, 200)).toBeCloseTo(400);
    expect(degreeFreq(-5, 200)).toBeCloseTo(100);
    expect(degreeFreq(3, 200)).toBeCloseTo(200 * Math.pow(2, 7 / 12));
  });
  it('defaults music on at a moderate volume', () => {
    expect(DEFAULT_SETTINGS.music).toBe(true);
    expect(DEFAULT_SETTINGS.musicVolume).toBeGreaterThan(0);
  });
});

describe('voice', () => {
  const v = (name: string, lang = 'en-US') => ({ name, lang, voiceURI: name, default: false, localService: true }) as SpeechSynthesisVoice;
  it('prefers natural voices over robotic defaults', async () => {
    const { bestVoice, isNaturalVoice } = await import('./audio');
    const list = [v('Microsoft David - English (United States)'), v('Google UK English Male', 'en-GB'), v('Microsoft Ava Online (Natural) - English (United States)'), v('Google français', 'fr-FR')];
    expect(bestVoice(list)?.name).toMatch(/Ava Online \(Natural\)/);
    expect(isNaturalVoice(list[0])).toBe(false);
    expect(isNaturalVoice(list[1])).toBe(true);
    expect(bestVoice([v('Google français', 'fr-FR')])).toBeUndefined();
  });
  it('keys clips by words only and covers every fixed phrase', async () => {
    const { clipKey, fixedPhrases, countPhrase } = await import('../data/phrases');
    expect(clipKey('Rest. Next')).toBe('rest next');
    expect(clipKey('One, two, kick!')).toBe('one two kick');
    expect(countPhrase(3)).toBe('Three');
    const all = fixedPhrases().map(clipKey);
    expect(all).toContain('round 12');
    expect(new Set(all).size).toBe(all.length);
  });
});

describe('voice speed', () => {
  it('time-stretches without changing pitch', async () => {
    const { wsola, audibleRange } = await import('./timeStretch');
    const sr = 8000;
    const f = 200; // Hz
    const input = new Float32Array(sr); // 1 s tone
    for (let i = 0; i < input.length; i++) input[i] = Math.sin((2 * Math.PI * f * i) / sr) * 0.5;
    const { out } = wsola(input, 1.25, sr);
    expect(out.length).toBe(Math.round(sr / 1.25));
    // Same pitch: count zero crossings in the steady middle part.
    const crossings = (d: Float32Array, a: number, b: number) => {
      let n = 0;
      for (let i = a + 1; i < b; i++) if (d[i - 1] < 0 !== d[i] < 0) n++;
      return n / ((b - a) / sr);
    };
    expect(crossings(out, 800, 5600)).toBeGreaterThan(2 * f * 0.95);
    expect(crossings(out, 800, 5600)).toBeLessThan(2 * f * 1.05);
    // Silence trimming keeps a little padding.
    const padded = new Float32Array(sr * 2);
    padded.set(input, sr / 2);
    const [a, b] = audibleRange(padded, sr);
    expect(a).toBeGreaterThan(sr / 2 - 0.05 * sr);
    expect(b).toBeLessThan(sr / 2 + sr + 0.05 * sr);
  });
  it('moves the old default speech rate to 1.25', () => {
    const d = parseData({ settings: { rate: 1.05 } });
    expect(d.settings.rate).toBe(1.25);
    expect(parseData({ settings: { rate: 0.9 } }).settings.rate).toBe(0.9);
  });
});

describe('essentials, favourites and practice', () => {
  it('marks a core set of starter combos as essential', async () => {
    const { ESSENTIAL_IDS, PRESET_COMBOS: P } = await import('../data/combos');
    const ess = P.filter((c) => c.essential);
    expect(ess.map((c) => c.id).sort()).toEqual([...ESSENTIAL_IDS].sort()); // every id exists
    expect(ess).toHaveLength(27);
    expect(ess.filter((c) => c.items.includes('switch-kick'))).toHaveLength(7);
  });

  it('has a second set of 20 combos to follow the essentials, in learning order', async () => {
    const { ESSENTIAL_IDS, ESSENTIAL2_IDS, PRESET_COMBOS: P } = await import('../data/combos');
    const pool = resolvePool({ kind: 'essentials2', comboIds: [] }, P, []);
    expect(pool.map((c) => c.id)).toEqual(ESSENTIAL2_IDS); // every id exists, order kept
    expect(new Set(ESSENTIAL2_IDS).size).toBe(20);
    expect(pool.filter((c) => c.items.length < 4).map((c) => c.name)).toEqual([]); // long ones only
    expect(ESSENTIAL2_IDS.filter((id) => ESSENTIAL_IDS.includes(id))).toEqual([]);
    expect(parseWorkout({ id: 'w', name: 'x', config: {}, pool: { kind: 'essentials2', comboIds: [] } })?.pool.kind).toBe('essentials2');
  });

  it('counts sessions per combo and finds what is due', async () => {
    const { practiceStats, daysSince } = await import('./stats');
    const { dueCombos, resolvePool } = await import('./plans');
    const now = new Date('2026-06-15T12:00:00');
    const h = (daysAgo: number, combos: string[]) => ({ date: new Date(now.getTime() - daysAgo * 86_400_000).toISOString(), combos }) as SessionLog;
    const history = [h(1, ['Jab Cross', 'Jab Cross Kick']), h(10, ['Jab Cross', 'Classic Four']), h(3, ['jab cross'])];
    const stats = practiceStats(history);
    expect(stats.get('jab cross')?.sessions).toBe(3);
    expect(daysSince(stats.get('jab cross'), now)).toBe(1);
    expect(daysSince(stats.get('classic four'), now)).toBe(10);
    expect(daysSince(undefined, now)).toBe(Infinity);

    const fav = PRESET_COMBOS.find((c) => c.level === 'advanced')!;
    const due = dueCombos(PRESET_COMBOS, [], { favorites: [fav.id], history, now }).map((c) => c.name);
    expect(due).toContain(fav.name); // favourite, never drilled
    expect(due).toContain('Classic Four'); // essential, 10 days ago
    expect(due).not.toContain('Jab Cross'); // drilled yesterday
    expect(due.indexOf('Classic Four')).toBeGreaterThan(due.indexOf(fav.name)); // never-drilled first
    expect(resolvePool({ kind: 'favorites', comboIds: [] }, PRESET_COMBOS, [], { favorites: [fav.id], history: [] })).toEqual([fav]);
  });

  it('keeps favourites as a clean list of ids', () => {
    expect(parseData({ settings: { favorites: ['a', 3, 'b'] } }).settings.favorites).toEqual(['a', 'b']);
    expect(parseData({}).settings.favorites).toEqual([]);
  });
});

describe('own combos', () => {
  it('join the pool for the level you gave them', async () => {
    const { resolvePool } = await import('./plans');
    const own: Combo = { id: 'c-x', name: 'My Thing', items: ['jab'], level: 'intermediate', style: 'numbers' };
    const all = [...PRESET_COMBOS, own];
    expect(resolvePool({ kind: 'intermediate', comboIds: [] }, all, [own]).map((c) => c.id)).toContain('c-x');
    expect(resolvePool({ kind: 'beginner', comboIds: [] }, all, [own]).map((c) => c.id)).not.toContain('c-x');
    expect(resolvePool({ kind: 'all', comboIds: [] }, all, [own]).map((c) => c.id)).toContain('c-x');
    expect(resolvePool({ kind: 'mine', comboIds: [] }, all, [own])).toEqual([own]);
  });
});

describe('tightening strike clips', () => {
  it('shortens a long pause inside a word but keeps short stops', async () => {
    const { pauseCuts, spliceRanges } = await import('./timeStretch');
    const sr = 8000;
    const tone = (sec: number) => Array.from({ length: Math.round(sec * sr) }, (_, i) => Math.sin((2 * Math.PI * 220 * i) / sr) * 0.5);
    const gap = (sec: number) => Array.from({ length: Math.round(sec * sr) }, () => 0);
    const long = new Float32Array([...tone(0.3), ...gap(0.2), ...tone(0.3)]);
    const out = spliceRanges(long, pauseCuts(long, sr), sr);
    expect(out.length / sr).toBeGreaterThan(0.6 + 0.07);
    expect(out.length / sr).toBeLessThan(0.6 + 0.11); // 200 ms pause → ~90 ms
    const short = new Float32Array([...tone(0.3), ...gap(0.06), ...tone(0.3)]);
    expect(pauseCuts(short, sr)).toHaveLength(1); // untouched
  });
});

describe('technique videos', () => {
  it('every technique has a suggested YouTube video', async () => {
    const { TECHNIQUES } = await import('../data/techniques');
    for (const t of TECHNIQUES) expect(t.videoId, t.id).toMatch(/^[A-Za-z0-9_-]{11}$/);
    expect(new Set(TECHNIQUES.map((t) => t.videoId)).size).toBe(TECHNIQUES.length);
  });
});

describe('seo', () => {
  it('gives every indexed page a unique title, description and trailing-slash canonical URL', async () => {
    const { indexedPaths, pageMeta, canonicalUrl, fullTitle } = await import('./seo');
    const paths = indexedPaths();
    const titles = paths.map((p) => fullTitle(pageMeta(p)));
    expect(new Set(titles).size).toBe(paths.length);
    for (const p of paths) {
      const m = pageMeta(p);
      expect(m.description.length).toBeGreaterThan(50);
      expect(fullTitle(m).length).toBeLessThan(110);
    }
    expect(pageMeta('/learn/jab').title).toMatch(/Jab/);
    expect(canonicalUrl('/learn/jab')).toBe('https://muaythaitrainer.app/learn/jab/');
    expect(canonicalUrl('/')).toBe('https://muaythaitrainer.app/');
  });
});

describe('training music', () => {
  it('gives downloaded tracks clean names from their file names', async () => {
    const { trackNameFromFile, TRAINING_TRACKS } = await import('./music');
    expect(trackNameFromFile('gr0za-racing-racing-speed-brass-music-610347.mp3')).toBe('Racing Speed Brass Music');
    expect(trackNameFromFile('gr0za-rap-rap-beat-610255.mp3')).toBe('Rap Beat');
    expect(trackNameFromFile('echoes_of_lumen-trap-beat-heavy-bass-586976.mp3')).toBe('Trap Beat Heavy Bass');
    expect(trackNameFromFile('alex-morgan-dark-trap-lazy-beat-instrumental-587390.mp3')).toBe('Dark Trap Lazy Beat');
    const names = TRAINING_TRACKS.map((t) => t.name);
    expect(new Set(names).size).toBe(names.length); // no two the same
    expect(trackNameFromFile('alex-morgan-trap-591318.mp3')).toBe('Trap');
    expect(TRAINING_TRACKS).toHaveLength(22);
  });
});

describe('shuffle order', () => {
  it('plays every track once before any repeats, across rounds', async () => {
    const { takeNext } = await import('./shuffleQueue');
    const files = ['a', 'b', 'c', 'd', 'e'];
    const rand = mulberry32(7);
    let q = null;
    const played: string[] = [];
    for (let i = 0; i < 25; i++) {
      const r = takeNext(q, files, rand);
      q = r.queue;
      played.push(r.file!);
    }
    for (let round = 0; round < 5; round++) expect([...played.slice(round * 5, round * 5 + 5)].sort()).toEqual(files);
    for (let i = 1; i < played.length; i++) expect(played[i]).not.toBe(played[i - 1]); // no track twice in a row
  });

  it('drops removed tracks, passes over broken ones and can avoid a first track', async () => {
    const { takeNext, newQueue } = await import('./shuffleQueue');
    const rand = mulberry32(3);
    // 'a' and 'b' played; 'c' was removed.
    const seen = new Set<string>();
    let cur: { order: string[]; next: number } | null = { order: ['a', 'b', 'c', 'd'], next: 2 };
    const r = takeNext(cur, ['a', 'b', 'd'], rand);
    cur = r.queue;
    seen.add(r.file!);
    expect(seen).toEqual(new Set(['d']));
    expect(takeNext({ order: ['a', 'b'], next: 0 }, ['a', 'b'], rand, new Set(['a'])).file).toBe('b');
    expect(takeNext(null, ['a'], rand, new Set(['a'])).file).toBeNull();
    for (let i = 0; i < 20; i++) expect(newQueue(['a', 'b', 'c'], mulberry32(i), 'a').order[0]).not.toBe('a');
  });
});

describe('history dashboard', () => {
  const at = (d: string, min = 20, combos: string[] = []) => ({ date: new Date(`${d}T18:00:00`).toISOString(), durationSec: min * 60, combos }) as SessionLog;
  it('computes best streak, daily levels, weekly totals and top combos', async () => {
    const { bestStreak, activityGrid, weeklyTotals, topCombos } = await import('./stats');
    const h = [at('2026-11-02', 5, ['Jab Cross']), at('2026-11-03', 15, ['Jab Cross', 'Teep Kick']), at('2026-11-04', 40, ['Jab Cross']), at('2026-11-10', 25), at('2026-11-10', 10)];
    expect(bestStreak(h)).toBe(3);
    const today = new Date('2026-11-12T12:00:00');
    const grid = activityGrid(h, 3, today);
    expect(grid).toHaveLength(3);
    expect(grid[0][0].key).toBe('2026-10-26'); // a Monday, 2 weeks before this one
    const lvl = Object.fromEntries(grid.flat().map((d) => [d.key, d.level]));
    expect([lvl['2026-11-02'], lvl['2026-11-03'], lvl['2026-11-04'], lvl['2026-11-10']]).toEqual([1, 2, 4, 4]); // Nov 10: 35 min
    expect(grid.flat().find((d) => d.key === '2026-11-13')?.future).toBe(true);
    const weeks = weeklyTotals(h, 2, today);
    expect(weeks).toEqual([
      { start: '2026-11-02', minutes: 60, sessions: 3 },
      { start: '2026-11-09', minutes: 35, sessions: 2 },
    ]);
    // Without round info, a session counts its length: 5 + 15/2 + 40 min for Jab Cross, 15/2 for Teep Kick.
    expect(topCombos(h)).toEqual([
      { name: 'Jab Cross', minutes: 52.5, sessions: 3 },
      { name: 'Teep Kick', minutes: 7.5, sessions: 1 },
    ]);
    const { fmtComboTime } = await import('./stats');
    expect([0.5, 1, 52.5, 60, 125.2, 600].map(fmtComboTime)).toEqual(['30s', '1m', '53m', '1h', '2h 5m', '10h']);
    // Drills count their combo time (not get-ready or rests), shared between the combos they used.
    const drill = { ...at('2026-11-05', 9, ['Teep Kick', 'Knee']), completedRounds: 4, roundSec: 30 } as SessionLog;
    expect(topCombos([drill])).toEqual([
      { name: 'Knee', minutes: 1, sessions: 1 },
      { name: 'Teep Kick', minutes: 1, sessions: 1 },
    ]);
  });
});

describe('plan week columns', () => {
  it('shows 26 weeks from the start month, longer if the plan needs it', async () => {
    const { planWeekColumns } = await import('./plans');
    const base = { id: 'p', name: 'x', workoutId: 'w', start: '2026-11-22', days: 30, weekdays: [2, 4, 6], reminder: { enabled: false, time: '18:00' }, marks: {} };
    const cols = planWeekColumns(base);
    expect(cols).toHaveLength(26);
    expect(cols[0][0]).toBe('2026-10-26'); // Monday before Nov 1 (a Sunday)
    expect(cols.every((c) => c.length === 7)).toBe(true);
    expect(planWeekColumns(base, 13)).toHaveLength(13);
    const long = planWeekColumns({ ...base, days: 365 }); // a year-long plan grows past 26 weeks
    expect(long[long.length - 1][6] >= '2027-11-21').toBe(true);
  });
});

describe('session filters', () => {
  // Local times, so "a day" means the user's day.
  const at = (y: number, m: number, d: number, h: number) => new Date(y, m - 1, d, h).toISOString();
  const today = new Date(2026, 10, 24, 12);
  const list = [
    { id: 'late', date: at(2026, 11, 24, 23), mode: 'drill' as const, rounds: 12, roundSec: 35, combos: ['Jab Cross'], workoutId: 'w1' },
    { id: 'early', date: at(2026, 11, 24, 0), mode: 'rounds' as const, rounds: 3, roundSec: 180, combos: ['Teep Kick'] },
    { id: 'edge', date: at(2026, 11, 18, 0), mode: 'drill' as const, rounds: 12, roundSec: 35, combos: ['Jab Teep'], workoutId: 'w2' },
    { id: 'old', date: at(2026, 11, 17, 23), rounds: 3, roundSec: 180, combos: ['Classic Four'] },
  ];
  const ids = (f: Parameters<typeof filterSessions>[1]) => filterSessions(list, f, today).map((s) => s.id);

  it('keeps everything when nothing is set', () => expect(ids({})).toEqual(['late', 'early', 'edge', 'old']));
  it('picks one local day, start to end', () => expect(ids({ day: '2026-11-24' })).toEqual(['late', 'early']));
  it('a day wins over a period', () => expect(ids({ day: '2026-11-17', days: 7 })).toEqual(['old']));
  // Nov 16 and Nov 23 2026 are Mondays: a week runs Monday 00:00 to Sunday 23:59, local time.
  it('picks one week, Monday to Sunday', () => {
    expect(ids({ week: '2026-11-16' })).toEqual(['edge', 'old']);
    expect(ids({ week: '2026-11-23' })).toEqual(['late', 'early']);
    expect(ids({ week: '2026-11-09' })).toEqual([]);
  });
  it('counts today in the last N days', () => expect(ids({ days: 7 })).toEqual(['late', 'early', 'edge']));
  it('treats old entries without a mode as rounds', () => {
    expect(ids({ type: 'rounds' })).toEqual(['early', 'old']);
    expect(ids({ type: 'drill' })).toEqual(['late', 'edge']);
  });
  it('filters by workout', () => expect(ids({ workoutId: 'w1' })).toEqual(['late']));
  it('combines filters', () => expect(ids({ days: 7, type: 'drill', workoutId: 'w2' })).toEqual(['edge']));
});

describe('Strike drill', () => {
  it('drills just that strike for exactly three minutes, for every strike', () => {
    for (const t of STRIKES) {
      const { config, pool, techniqueId } = practiceLaunch(t, null);
      const plan = buildPlan(config, pool, 1);
      const work = plan.segments.filter((s) => s.kind === 'round');
      expect(work).toHaveLength(1);
      expect(work[0].end - work[0].start).toBe(180_000);
      expect(plan.segments.map((s) => s.kind)).toEqual(['prep', 'round']);
      expect(pool[0].items).toEqual([t.id]);
      expect(techniqueId).toBe(t.id);
    }
  });
  it('keeps your usual pace but not the rest of your last setup', () => {
    const { config } = practiceLaunch(STRIKES[0], { mode: 'rounds', drillSec: 30, drillCount: 40, minGap: 1, maxGap: 2 });
    expect(config).toMatchObject({ mode: 'drill', drillSec: 180, drillCount: 1, minGap: 1, maxGap: 2 });
  });
});

describe('drill progress ring', () => {
  const cfg = { ...DEFAULT_CONFIG, mode: 'drill' as const, drillSec: 30, drillRestSec: 10, drillCount: 3, prepSec: 10 };
  const pool = [{ id: 'a', items: ['jab'] }, { id: 'b', items: ['cross'] }];
  const plan = buildPlan(cfg, pool, 1);
  const at = (sec: number) => drillProgress(plan, sec * 1000);

  it('starts empty during get-ready', () => expect(at(5)).toEqual({ total: 3, completed: 0, progress: 0, label: '3 to go' }));
  it('fills through the current combo', () => {
    expect(at(10)).toEqual({ total: 3, completed: 0, progress: 0, label: '2 left' });
    expect(at(25)).toEqual({ total: 3, completed: 0, progress: 0.5, label: '2 left' });
  });
  it('holds still during the rest', () => {
    expect(at(40)).toEqual({ total: 3, completed: 1, progress: 1, label: '2 to go' });
    expect(at(49)).toEqual({ total: 3, completed: 1, progress: 1, label: '2 to go' });
  });
  it('says when it is the last one, and ends full', () => {
    expect(at(90 + 15).label).toBe('Last combo');
    expect(at(plan.total / 1000)).toEqual({ total: 3, completed: 3, progress: 3, label: '' });
  });
  it('never runs backwards', () => {
    let last = 0;
    for (let ms = 0; ms <= plan.total; ms += 250) {
      const p = drillProgress(plan, ms).progress;
      expect(p).toBeGreaterThanOrEqual(last);
      last = p;
    }
  });
  it('shows no count for a single combo', () => {
    const one = buildPlan({ ...cfg, drillCount: 1 }, pool, 1);
    expect(drillProgress(one, 20_000).label).toBe('');
  });
});

describe('session start and finish', () => {
  const at = (d: number, h: number, m: number) => new Date(2026, 10, d, h, m).getTime();
  const log = (id: string, end: number, durationSec: number) => ({ id, date: new Date(end).toISOString(), durationSec });

  it('keeps the real start, pauses included', () => {
    const start = at(24, 17, 40);
    const end = at(24, 18, 11);
    const t = sessionTimes(log(sessionId(start, end), end, 1330)); // 22 min trained over 31 min
    expect(t).toEqual({ start: new Date(start), end: new Date(end), exact: true });
  });
  it('estimates the start of older sessions, and says so', () => {
    const end = at(24, 18, 11);
    const t = sessionTimes(log('s-abc123', end, 1320));
    expect(t.start.getTime()).toBe(at(24, 17, 49));
    expect(t.exact).toBe(false);
    expect(sessionTimeRange(log('s-abc123', end, 1320)).startsWith('~')).toBe(true);
  });
  it('ignores an impossible start', () => {
    const end = at(24, 18, 0);
    expect(sessionTimes(log(sessionId(end + 60_000, end), end, 600)).exact).toBe(false); // after the finish
    expect(sessionTimes(log(sessionId(end - 60_000, end), end, 600)).exact).toBe(false); // too short for the time trained
    expect(sessionTimes(log(sessionId(at(20, 18, 0), end), end, 600)).exact).toBe(false); // days earlier
  });
  it('names the day before when it ran past midnight', () => {
    const end = at(25, 0, 0);
    const range = sessionTimeRange(log(sessionId(at(24, 23, 57), end), end, 160));
    const tue = new Date(at(24, 23, 57)).toLocaleDateString(undefined, { weekday: 'short' });
    expect(range.startsWith(`${tue} `)).toBe(true);
  });
  it('leaves sample sessions alone', () => {
    const end = at(24, 18, 0);
    expect(sessionTimes(log('demo-mwrpzce1-s-2026-11-24', end, 600)).exact).toBe(false);
  });
});

describe('Learn sessions in history', () => {
  // What a strike drill is logged as.
  const logOf = (t: (typeof STRIKES)[number]) => {
    const { config, pool } = practiceLaunch(t, null);
    return { mode: config.mode, rounds: config.drillCount, roundSec: config.drillSec, combos: [pool[0].name] };
  };

  it('still recognises the older one-minute drills', () => {
    expect(sessionType({ ...logOf(STRIKES[0]), roundSec: 60 })).toBe('learn');
  });
  it('recognises the drill of every strike', () => {
    for (const t of STRIKES) {
      expect(learnedStrike(logOf(t))?.id).toBe(t.id);
      expect(sessionType(logOf(t))).toBe('learn');
    }
  });
  it('leaves other sessions as they are', () => {
    const jab = logOf(STRIKES[0]);
    expect(sessionType({ ...jab, rounds: 12 })).toBe('drill'); // a full drill
    expect(sessionType({ ...jab, roundSec: 30 })).toBe('drill'); // another length
    expect(sessionType({ ...jab, combos: ['Jab Cross'] })).toBe('drill'); // a combo
    expect(sessionType({ ...jab, combos: [] })).toBe('drill');
    expect(sessionType({ ...jab, workoutId: 'w1' })).toBe('drill'); // from a saved workout
    expect(sessionType({ ...jab, mode: 'rounds' as const })).toBe('rounds');
  });
  it('has its own filter, apart from Combo drill', () => {
    const list = [
      { id: 'learn', date: new Date().toISOString(), ...logOf(STRIKES[0]) },
      { id: 'drill', date: new Date().toISOString(), mode: 'drill' as const, rounds: 12, roundSec: 35, combos: ['Jab Cross'] },
    ];
    expect(filterSessions(list, { type: 'learn' }).map((s) => s.id)).toEqual(['learn']);
    expect(filterSessions(list, { type: 'drill' }).map((s) => s.id)).toEqual(['drill']);
  });
});

describe('drum hits from the music', () => {
  type Sound = (ms: number) => number[];
  /** A drum at `bpm`: a sharp rise in the given bands, then a fall, over a steady held note. */
  const drum = (bpm: number, loud: number, shape = [1, 0.6, 0.4, 0.3, 0.2]): Sound => (ms) => {
    const since = ms % (60_000 / bpm);
    return shape.map((s) => loud * (0.05 + s * Math.exp(-since / 80)));
  };
  const run = (sound: Sound, seconds: number, fps = 60) => {
    const b = new BeatTracker();
    const hits: { ms: number; strength: number }[] = [];
    for (let k = 0; k < seconds * fps; k++) {
      const ms = (k * 1000) / fps;
      const { hit } = b.update(sound(ms), ms);
      if (hit) hits.push({ ms, strength: hit });
    }
    return hits;
  };

  it('finds each hit once, at any tempo', () => {
    for (const bpm of [80, 120, 160]) expect(Math.abs(run(drum(bpm, 0.5), 30).length - bpm / 2)).toBeLessThanOrEqual(2);
  });
  it('lands on the hit', () => {
    for (const { ms } of run(drum(120, 0.5), 20)) expect(Math.min(ms % 500, 500 - (ms % 500))).toBeLessThan(40);
  });
  it('works the same for quiet and loud tracks', () => {
    const at = (loud: number) => run(drum(120, loud), 20).map((h) => h.ms);
    expect(at(0.05)).toEqual(at(0.9));
  });
  it('keeps up on a slow phone', () => expect(Math.abs(run(drum(120, 0.5), 30, 24).length - 60)).toBeLessThanOrEqual(2));
  it('ignores silence, a held note and a wobbling bass note', () => {
    expect(run(() => [0, 0, 0, 0, 0], 10)).toEqual([]);
    expect(run(() => [0.5, 0.4, 0.2, 0.1, 0.1], 10).length).toBeLessThanOrEqual(1);
    expect(run((ms) => [0.4 + 0.15 * Math.sin(ms / 12), 0.2, 0.1, 0.05, 0.05], 10).length).toBeLessThanOrEqual(1);
  });
  it('hits harder on a kick than on a cymbal of the same song, however soft the song', () => {
    const avg = (h: { strength: number }[]) => h.reduce((a, x) => a + x.strength, 0) / h.length;
    for (const loud of [0.05, 0.9]) {
      const kick = drum(120, loud, [1, 0.8, 0.4, 0.2, 0.1]);
      const cymbal = drum(120, loud, [0, 0, 0.1, 1, 1]);
      const hits = run((ms) => kick(ms).map((v, i) => v + cymbal(ms + 250)[i]), 20); // a cymbal between kicks
      const onKick = hits.filter(({ ms }) => Math.min(ms % 500, 500 - (ms % 500)) < 60);
      const between = hits.filter(({ ms }) => Math.abs((ms % 500) - 250) < 60);
      expect(onKick.length).toBeGreaterThan(30);
      expect(between.length).toBeGreaterThan(30);
      expect(avg(onKick)).toBeGreaterThan(0.7);
      expect(avg(between)).toBeLessThan(0.45);
    }
  });
});

import { TRAINING_TRACKS, loudnessGain } from './music';
describe('music loudness', () => {
  it('has a measured loudness for every track, so they all play equally loud', () => {
    for (const t of [...TRAINING_TRACKS.map((x) => x.file), 'calm.mp3']) expect(loudnessGain(`/music/${t}?v=1`), t).not.toBe(1);
    // the loudest track comes down, the quietest goes up
    expect(loudnessGain('/music/gr0za-energy-energy-music-627556.mp3')).toBeLessThan(0.65);
    expect(loudnessGain('/music/yevhenastafiev-fun-fun-hip-hop-534564.mp3')).toBeGreaterThan(1.2);
  });
});

import { ROUTINES, STRETCHES, STRETCH_BY_ID } from '../data/mobility';
import { NEXT_SEC, SWITCH_SEC, buildMobilityPlan, mobilityAt, mobilityProgress, stretchesDone } from './mobility';
import { rowToSession, sessionToRow } from './sync';
import { topCombos } from './stats';

describe('mobility', () => {
  it('every routine uses known stretches with sensible times', () => {
    expect(new Set(STRETCHES.map((s) => s.id)).size).toBe(STRETCHES.length);
    for (const r of ROUTINES) {
      expect(r.items.length).toBeGreaterThan(3);
      for (const it of r.items) {
        expect(STRETCH_BY_ID[it.stretchId], `${r.id}: ${it.stretchId}`).toBeDefined();
        expect(it.sec).toBeGreaterThanOrEqual(15);
      }
    }
  });

  it('plans prep, both sides with a switch, and a short gap before each next stretch', () => {
    const routine = { id: 'x', name: 'X', blurb: '', items: [{ stretchId: 'pigeon', sec: 30 }, { stretchId: 'butterfly', sec: 40 }] };
    const plan = buildMobilityPlan(routine, 10);
    expect(plan.segments.map((s) => [s.kind, s.side ?? '-'])).toEqual([
      ['prep', 'left'],
      ['stretch', 'left'],
      ['switch', 'right'],
      ['stretch', 'right'],
      ['next', '-'],
      ['stretch', '-'],
    ]);
    expect(plan.total).toBe((10 + 30 + SWITCH_SEC + 30 + NEXT_SEC + 40) * 1000);
    expect(plan.count).toBe(2);
  });

  it('counts a one-sided stretch done only after both sides', () => {
    const routine = { id: 'x', name: 'X', blurb: '', items: [{ stretchId: 'pigeon', sec: 30 }, { stretchId: 'butterfly', sec: 40 }] };
    const plan = buildMobilityPlan(routine, 10);
    expect(stretchesDone(plan, 41_000)).toBe(0); // left side done
    expect(stretchesDone(plan, 75_000)).toBe(1); // right side done
    expect(mobilityProgress(plan, 40_000)).toBeCloseTo(0.5); // left side = half the stretch
    expect(mobilityAt(plan, 42_000).segment?.kind).toBe('switch');
    expect(mobilityAt(plan, plan.total).index).toBe(-1);
    expect(stretchesDone(plan, plan.total)).toBe(2);
  });

  it('logs as its own session type, syncs its mode, and stays out of Most drilled', () => {
    const s: SessionLog = {
      id: 's1', date: new Date().toISOString(), mode: 'mobility', rounds: 7, completedRounds: 7, roundSec: 50, restSec: 8,
      callouts: 0, combos: ['Post-training cool-down'], durationSec: 420,
    };
    expect(sessionType(s)).toBe('mobility');
    expect(rowToSession(sessionToRow(s)).mode).toBe('mobility');
    expect(topCombos([s])).toEqual([]);
  });
});

import { MOBILITY_PHRASES, clipKey } from '../data/phrases';
import manifest from '../../public/voice/manifest.json';

describe('mobility voice', () => {
  it('every stretch name and mobility phrase has a recorded coach clip', () => {
    const clips = (manifest as { clips: Record<string, string> }).clips;
    for (const t of [...STRETCHES.map((s) => s.name), ...Object.values(MOBILITY_PHRASES)]) expect(clips[clipKey(t)], t).toBeDefined();
  });
});

import { ACTIVITIES, ENDURANCE_SESSIONS, ENDURANCE_BY_ID } from '../data/endurance';
import { ENDURANCE_PHRASES, MINUTE_CHECKINS, minutesDonePhrase } from '../data/phrases';
import { blocksDone, buildEndurancePlan, enduranceAt, enduranceProgress, paceAt, workDone } from './endurance';

describe('endurance', () => {
  it('lays out prep, work and rest blocks back to back', () => {
    for (const s of ENDURANCE_SESSIONS) {
      const plan = buildEndurancePlan(s, ['a', 'b'], 7, 10);
      expect(plan.segments[0].kind, s.id).toBe('prep');
      for (let i = 1; i < plan.segments.length; i++) expect(plan.segments[i].start, s.id).toBe(plan.segments[i - 1].end);
      expect(plan.total, s.id).toBe(plan.segments.at(-1)!.end);
      expect(plan.workCount, s.id).toBe(s.blocks.filter((b) => b.kind === 'work').length);
      for (const e of plan.events) expect(e.at <= plan.total, s.id).toBe(true);
    }
  });

  it('fight rounds: 5 × 3 min with a minute of rest', () => {
    const plan = buildEndurancePlan(ENDURANCE_BY_ID['fight-sim'], ['a'], 1, 10);
    expect(plan.workCount).toBe(5);
    expect(plan.total).toBe((10 + 5 * 180 + 4 * 60) * 1000);
    expect(enduranceAt(plan, 10_000 + 180_000 + 1000).segment?.kind).toBe('rest');
    expect(blocksDone(plan, 10_000 + 180_000 + 1000)).toBe(1);
    expect(enduranceProgress(plan, 10_000 + 90_000)).toBeCloseTo(0.5);
    expect(workDone(plan, plan.total)).toBe(5 * 180_000);
    expect(enduranceAt(plan, plan.total).index).toBe(-1);
  });

  it('pace changes, check-ins every 5 minutes and a last-minute call', () => {
    const plan = buildEndurancePlan(ENDURANCE_BY_ID['roadwork'], [], 1, 10);
    const work = plan.segments[1];
    expect(paceAt(work, work.start)).toBe('easy');
    expect(paceAt(work, work.start + 6 * 60_000)).toBe('moderate');
    const checkins = plan.events.filter((e) => e.type === 'checkin').map((e) => (e.type === 'checkin' ? e.minutes : 0));
    expect(checkins).toEqual([10, 15]); // 5 min is a pace change instead
    expect(plan.events.some((e) => e.type === 'last-minute' && e.at === work.end - 60_000)).toBe(true);
    expect(plan.events.some((e) => e.type === 'call')).toBe(false); // no combos while running
  });

  it('shadowboxing calls combos, closer together at a hard pace', () => {
    const plan = buildEndurancePlan(ENDURANCE_BY_ID['steady-shadow'], ['a', 'b', 'c'], 3, 10);
    const work = plan.segments[1];
    const calls = plan.events.filter((e) => e.type === 'call').map((e) => e.at);
    const gaps = (from: number, to: number) => {
      const c = calls.filter((t) => t >= from && t < to);
      return c.slice(1).map((t, i) => t - c[i]);
    };
    for (const g of gaps(work.start, work.start + 3 * 60_000)) expect(g).toBeGreaterThanOrEqual(10_000);
    for (const g of gaps(work.start + 13 * 60_000 + 6000, work.end)) expect(g).toBeLessThanOrEqual(6000);
  });

  it('every endurance phrase and activity has a recorded coach clip, and sessions sync', () => {
    const clips = (manifest as { clips: Record<string, string> }).clips;
    for (const t of [...Object.values(ENDURANCE_PHRASES), ...Object.values(ACTIVITIES).map((a) => a.name), ...MINUTE_CHECKINS.map(minutesDonePhrase)])
      expect(clips[clipKey(t)], t).toBeDefined();
    const s = {
      id: 'e1', date: new Date().toISOString(), mode: 'endurance' as const, rounds: 5, completedRounds: 5, roundSec: 180, restSec: 60,
      callouts: 40, combos: ['Fight rounds (5 × 3 min)'], durationSec: 1150, effort: 8,
    };
    expect(sessionType(s)).toBe('endurance');
    const back = rowToSession(sessionToRow(s));
    expect(back.mode).toBe('endurance');
    expect(back.effort).toBe(8);
  });

  it('syncs a session\'s finisher, and drops a malformed one', () => {
    const finisher = { label: 'Tabata', combo: 'Jab Cross', workSec: 20, restSec: 10, sets: 8, setsDone: 5 };
    const s = { id: 'f1', date: new Date().toISOString(), mode: 'drill' as const, rounds: 4, completedRounds: 4, roundSec: 30, restSec: 15, callouts: 4, combos: ['Jab Cross'], durationSec: 400, finisher };
    expect(sessionToRow(s).finisher).toEqual(finisher);
    expect(rowToSession(sessionToRow(s)).finisher).toEqual(finisher);
    expect(sessionToRow({ ...s, finisher: undefined }).finisher).toBeNull();
    expect(rowToSession({ ...sessionToRow(s), finisher: { label: 'x' } as never }).finisher).toBeUndefined();
  });
});

import { readRoutineTimes, routineDefaults, routineTimesList, sessionDefaults, stepSeconds, toRoutineTimes, withRoutineTimes, withSessionTimes } from './customTimes';
import { ROUTINE_BY_ID } from '../data/mobility';

describe('custom times', () => {
  it('steps by 5 s, 15 s, then a minute, never below 0', () => {
    expect(stepSeconds(30, 1)).toBe(35);
    expect(stepSeconds(5, -1)).toBe(0);
    expect(stepSeconds(0, -1)).toBe(0);
    expect(stepSeconds(60, 1)).toBe(75);
    expect(stepSeconds(75, -1)).toBe(60);
    expect(stepSeconds(60, -1)).toBe(55);
    expect(stepSeconds(300, 1)).toBe(360);
    expect(stepSeconds(360, -1)).toBe(300);
    expect(stepSeconds(900, -1)).toBe(840);
  });

  it('a routine takes your times and leaves out stretches set to 0', () => {
    const r = ROUTINE_BY_ID['cool-down'];
    const t = routineDefaults(r).map((x, i) => (i === 0 ? 0 : i === 1 ? 60 : x));
    const saved = toRoutineTimes(r, t);
    expect(saved).toEqual({ 'childs-pose': 0, 'hamstring-fold': 60 }); // only what you changed, by stretch
    const c = withRoutineTimes(r, saved);
    expect(c.items.length).toBe(r.items.length - 1);
    expect(c.items[0]).toEqual({ stretchId: 'hamstring-fold', sec: 60 });
    expect(routineTimesList(r, saved)).toEqual(t);
    expect(withRoutineTimes(r, {})).toBe(r);
  });

  it('a saved time stays with its stretch when the routine is reordered', () => {
    const r = ROUTINE_BY_ID['cool-down'];
    const saved = { quad: 90 };
    const reordered = { ...r, items: [...r.items].reverse() };
    expect(withRoutineTimes(reordered, saved).items.find((it) => it.stretchId === 'quad')?.sec).toBe(90);
    expect(readRoutineTimes(r, { quad: 90, nope: 5 })).toEqual({ quad: 90 }); // stretches no longer in it are dropped
  });

  it('old saves (a list in routine order) move to times by stretch, only if they still fit', () => {
    const r = ROUTINE_BY_ID['cool-down'];
    const old = routineDefaults(r).map((x, i) => (i === 2 ? 99 : x));
    expect(readRoutineTimes(r, old)).toEqual({ [r.items[2].stretchId]: 99 });
    expect(readRoutineTimes(r, [1, 2])).toEqual({});
    expect(withRoutineTimes(r, [1, 2])).toBe(r);
  });

  it('each routine uses a stretch at most once (times are saved by stretch)', () => {
    for (const x of ROUTINES) expect(new Set(x.items.map((it) => it.stretchId)).size, x.id).toBe(x.items.length);
  });

  it('a session scales its pace changes and drops rests left with no work around them', () => {
    const s = ENDURANCE_BY_ID['roadwork'];
    const half = withSessionTimes(s, [600]);
    expect(half.blocks[0].kind === 'work' && half.blocks[0].pace.map((p) => p.at)).toEqual([0, 150, 540]);
    const long = ENDURANCE_BY_ID['long-rounds'];
    const noSkip = withSessionTimes(long, sessionDefaults(long).map((x, i) => (i === 0 ? 0 : x))); // no skipping: no rest to start
    expect(noSkip.blocks.map((b) => b.kind)).toEqual(['work', 'rest', 'work']);
    const fight = ENDURANCE_BY_ID['fight-sim'];
    expect(withSessionTimes(fight, sessionDefaults(fight).map(() => 0)).blocks).toEqual([]);
  });

  it('repeated rounds are one group: how many, the time of each and the rest between', () => {
    const fight = ENDURANCE_BY_ID['fight-sim'];
    expect(sessionDefaults(fight)).toEqual([5, 180, 60]);
    expect(fight.blocks.map((b) => b.kind)).toEqual(['work', 'rest', 'work', 'rest', 'work', 'rest', 'work', 'rest', 'work']); // no rest after the last
    const three = withSessionTimes(fight, [3, 120, 30]);
    expect(three.blocks.map((b) => b.sec)).toEqual([120, 30, 120, 30, 120]);
    expect(three.blocks[0].kind === 'work' && three.blocks[0].pace.map((p) => p.at)).toEqual([0, 100]); // pace change moves with the round
    expect(withSessionTimes(fight, [4, 180, 0]).blocks.map((b) => b.kind)).toEqual(['work', 'work', 'work', 'work']); // no rest between
    const bike = ENDURANCE_BY_ID['airbike-intervals'];
    expect(bike.blocks.filter((b) => b.kind === 'work').length).toBe(12);
    expect(withSessionTimes(bike, sessionDefaults(bike).map((x, i) => (i === 2 ? 0 : x))).blocks.filter((b) => b.kind === 'work').length).toBe(2); // 0 rounds skips the group
  });
});

import { existsSync } from 'node:fs';

describe('stretch illustrations', () => {
  it('every stretch has an illustration', () => {
    for (const s of STRETCHES) expect(existsSync(`public/stretches/${s.id}.webp`), s.id).toBe(true);
  });
});


import { fmtDate } from './dates';
describe('dates', () => {
  it('shows dates as dd/mm/yyyy', () => {
    expect(fmtDate(new Date(2026, 11, 6))).toBe('06/12/2026');
    expect(fmtDate(new Date(2027, 0, 31))).toBe('31/01/2027');
  });
});

describe('plans of Mobility and Endurance', () => {
  it('resolves plan workout ids of every kind', async () => {
    const { resolvePlanWorkout, planWorkoutChoices } = await import('./planWorkout');
    expect(resolvePlanWorkout('mobility:warm-up', [])?.kind).toBe('mobility');
    expect(resolvePlanWorkout('endurance:nope', [])).toBeNull();
    expect(resolvePlanWorkout('w1', [])).toBeNull();
    expect(planWorkoutChoices([]).map((g) => g.label)).toEqual(['Mobility', 'Endurance']);
  });
  it('ticks the day from a mobility session of the plan', () => {
    const p = { id: 'p', name: 'x', workoutId: 'mobility:warm-up', start: '2026-11-02', days: 30, weekdays: [1], reminder: { enabled: false, time: '18:00' }, marks: {} };
    const log = { id: 's', date: new Date(2026, 10, 3, 9).toISOString(), mode: 'mobility' as const, rounds: 8, completedRounds: 8, roundSec: 30, restSec: 8, callouts: 0, combos: ['Warm-up'], durationSec: 300, workoutId: 'mobility:warm-up' };
    expect([...completedDays(p, [log])]).toEqual(['2026-11-03']);
    // Logged before sessions carried the routine's id: matched by its name.
    const { workoutId: _, ...older } = log;
    expect([...completedDays(p, [{ ...older, combos: ['Pre-training warm-up'] }])]).toEqual(['2026-11-03']);
    expect([...completedDays(p, [{ ...older, combos: ['Neck, shoulders & back'] }])]).toEqual([]);
  });
});

describe('motion path', () => {
  const hook = TECH_BY_ID['lead-hook'].phases;
  it('passes exactly through every step pose', () => {
    hook.forEach((ph, i) => {
      const p = pathPose(hook, i, 1);
      const want = withGuard(ph.pose);
      for (const k of Object.keys(want) as (keyof typeof want)[]) expect(p[k]).toBeCloseTo(want[k], 6);
    });
  });
  it('never overshoots the poses on either side of a step', () => {
    hook.forEach((_, i) => {
      const a = i === 0 ? withGuard({}) : withGuard(hook[i - 1].pose);
      const b = withGuard(hook[i].pose);
      for (let u = 0; u <= 1; u += 0.05) {
        const p = pathPose(hook, i, u);
        for (const k of Object.keys(b) as (keyof typeof b)[]) {
          expect(p[k]).toBeGreaterThanOrEqual(Math.min(a[k], b[k]) - 1e-6);
          expect(p[k]).toBeLessThanOrEqual(Math.max(a[k], b[k]) + 1e-6);
        }
      }
    });
  });
  it('keeps moving through the load instead of stopping on it', () => {
    const before = pathPose(hook, 0, 0.98).leadShoulder;
    const after = pathPose(hook, 1, 0.02).leadShoulder;
    expect(after - before).toBeGreaterThan(0.3);
  });
});
