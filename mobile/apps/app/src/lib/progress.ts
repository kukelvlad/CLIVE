/**
 * Persistent adaptive difficulty (Этап 2, PRODUCT_PLAN.md "Адаптивная сложность").
 *
 * No new table: each exercise's current level is derived from the user's own
 * `sessions` rows (the `level` column already exists). Staircase rule from the
 * product plan, computed independently per exercise:
 *   - the last 2 sessions were played at the same level and both ≥ 90% → level + 1
 *   - the last 2 sessions were played at the same level and both < 50%  → level − 1
 *   - otherwise the level stays where the last session was played.
 * Playing more often simply moves the level faster; there are no daily limits.
 *
 * Rows are loaded once per signed-in user and kept in a tiny in-memory store;
 * a finished session is appended locally right away (so "Play again" already
 * starts at the new level) and written to `sessions` through logSession.
 */
import { EXERCISES, type ExerciseId } from '@clive/exercises';
import { logSession, supabase } from '@clive/supabase-client';
import { useEffect, useState, useSyncExternalStore } from 'react';

export interface ProgressRow {
  exercise_id: string;
  level: number;
  score: number;
  total: number;
  played_at: string;
}

/** Highest level per exercise (each game maps the level to concrete difficulty itself). */
export const LEVEL_MAX: Record<ExerciseId, number> = {
  shopping: 7,
  odd: 5,
  yesterday: 4,
  chain: 6,
  pairs: 3,
  route: 2,
};

export const LEVEL_UP_PCT = 90;
export const LEVEL_DOWN_PCT = 50;

export function rowPct(r: { score: number; total: number }): number {
  return r.total > 0 ? Math.round((r.score / r.total) * 100) : 0;
}

/**
 * Pairs and Route used to log every finished game as 100% (Pairs: 6/6, Route: 1/1).
 * Real scoring (moves / mistakes) started with the build of 2026-12-08 21:06 UTC, so
 * older rows of these two games are ignored for levelling — otherwise two old "100%"
 * sessions would bump the level straight away. Route rows with total 1 are always the
 * old format (the new game logs out of 3).
 */
const SCORED_SINCE: Partial<Record<ExerciseId, number>> = {
  pairs: Date.parse('2026-12-08T21:06:00Z'),
  route: Date.parse('2026-12-08T21:06:00Z'),
};

/** Whether a session row counts for the level staircase. */
export function countsForLevel(r: ProgressRow): boolean {
  const since = SCORED_SINCE[r.exercise_id as ExerciseId];
  if (since === undefined) return true;
  if (r.exercise_id === 'route' && r.total <= 1) return false;
  const t = Date.parse(r.played_at);
  return Number.isNaN(t) || t >= since;
}

function clampLevel(id: string, lvl: number): number {
  const max = LEVEL_MAX[id as ExerciseId] ?? 5;
  return Math.max(1, Math.min(max, Math.round(lvl || 1)));
}

/** Current (next-to-play) level for one exercise from its sessions, oldest first. */
export function computeLevel(rows: ProgressRow[], id: string): number {
  const gs = rows.filter((r) => r.exercise_id === id && countsForLevel(r));
  if (!gs.length) return 1;
  const last = gs[gs.length - 1];
  const prev = gs[gs.length - 2];
  const lastLvl = clampLevel(id, last.level);
  if (prev && clampLevel(id, prev.level) === lastLvl) {
    const a = rowPct(last);
    const b = rowPct(prev);
    if (a >= LEVEL_UP_PCT && b >= LEVEL_UP_PCT) return clampLevel(id, lastLvl + 1);
    if (a < LEVEL_DOWN_PCT && b < LEVEL_DOWN_PCT) return clampLevel(id, lastLvl - 1);
  }
  return lastLvl;
}

/** Level after each session (what the next game would start at), for the Progress chart. */
export function levelHistory(rows: ProgressRow[], id: string): { at: string; level: number; played: number }[] {
  const gs = rows.filter((r) => r.exercise_id === id && countsForLevel(r));
  return gs.map((r, i) => ({ at: r.played_at, played: clampLevel(id, r.level), level: computeLevel(gs.slice(0, i + 1), id) }));
}

/* ── store ─────────────────────────────────────────────────────── */

let state: { userId: string | null; rows: ProgressRow[] | null } = { userId: null, rows: null };
let inflight: Promise<ProgressRow[]> | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

async function currentUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user?.id ?? null;
}

/** Loads (once per user) all of this user's sessions, oldest first. `force` re-reads the server. */
export async function loadProgress(force = false): Promise<ProgressRow[]> {
  const uid = await currentUserId();
  if (!uid) {
    state = { userId: null, rows: null };
    emit();
    return [];
  }
  if (!force && state.userId === uid && state.rows) return state.rows;
  if (inflight && !force) return inflight;
  const p = (async () => {
    const { data, error } = await supabase
      .from('sessions')
      .select('exercise_id,level,score,total,played_at')
      .eq('user_id', uid)
      .order('played_at', { ascending: true });
    if (error) throw error;
    const server = (data as ProgressRow[] | null) || [];
    // Keep locally appended rows the server doesn't have yet (insert still in flight / offline).
    const local = state.userId === uid && state.rows ? state.rows.filter((r) => (r as ProgressRow & { _local?: boolean })._local) : [];
    const lastServer = server.length ? new Date(server[server.length - 1].played_at).getTime() : 0;
    const pending = local.filter((r) => new Date(r.played_at).getTime() > lastServer + 1000);
    const rows = [...server, ...pending];
    state = { userId: uid, rows };
    emit();
    return rows;
  })();
  inflight = p;
  try {
    return await p;
  } catch {
    // Offline: keep whatever we had so games still start at the last known level.
    if (state.userId !== uid) state = { userId: uid, rows: [] };
    if (!state.rows) state = { userId: uid, rows: [] };
    emit();
    return state.rows || [];
  } finally {
    if (inflight === p) inflight = null;
  }
}

export function clearProgress() {
  state = { userId: null, rows: null };
  emit();
}

function getRows() {
  return state.rows;
}

/** All sessions of the signed-in user (null while loading). */
export function useProgressRows(): ProgressRow[] | null {
  const rows = useSyncExternalStore(subscribe, getRows, getRows);
  useEffect(() => {
    loadProgress().catch(() => undefined);
  }, []);
  return rows;
}

/**
 * Level the next game of `id` starts at. `ready` turns true once sessions are loaded
 * (or after 4 s, so a slow network never blocks playing — it then falls back to level 1
 * or the last known level).
 */
export function useExerciseLevel(id: ExerciseId): { level: number; max: number; ready: boolean } {
  const rows = useProgressRows();
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setTimedOut(true), 4000);
    return () => clearTimeout(t);
  }, []);
  return { level: rows ? computeLevel(rows, id) : 1, max: LEVEL_MAX[id], ready: rows !== null || timedOut };
}

const recordedListeners = new Set<() => void>();
/** Called after every recorded session (used by reminders.ts; avoids an import cycle). */
export function onSessionRecorded(cb: () => void) {
  recordedListeners.add(cb);
  return () => {
    recordedListeners.delete(cb);
  };
}

export interface LevelOutcome {
  played: number;
  next: number;
  max: number;
}

/**
 * Call once when a session is complete: appends it to the local store (so the next
 * game already uses the new level), writes it to `sessions`, and returns the level
 * that was played and the level the next session will start at.
 */
export function recordSession(id: ExerciseId, level: number, score: number, total: number, durationMs: number | null): LevelOutcome {
  const played = clampLevel(id, level);
  const row = { exercise_id: id, level: played, score, total, played_at: new Date().toISOString(), _local: true } as ProgressRow;
  const rows = [...(state.rows || []), row];
  state = { userId: state.userId, rows };
  emit();
  logSession(id, played, score, total, durationMs).catch(() => undefined);
  // Reminders depend on "trained today" and the streak — let listeners (reminders.ts) re-plan.
  recordedListeners.forEach((l) => {
    try {
      l();
    } catch {
      /* ignore */
    }
  });
  return { played, next: computeLevel(rows, id), max: LEVEL_MAX[id] };
}

export function exerciseTitle(id: string): string {
  return EXERCISES.find((e) => e.id === id)?.title || id;
}
