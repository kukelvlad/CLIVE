import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { supabase } from './client';

/**
 * Client-side analytics queue — ported from `inputs/clive-backend-pkg/events.md`
 * (stand clive-stg, no external SDK). Events are queued on-device (survives
 * app restart, via AsyncStorage — not SecureStore, which is sized for small
 * secrets, not a growing event list), then sent in batches through the
 * `track_events(p_batch jsonb)` RPC. `user_id` is never sent by the client;
 * the server reads it from the caller's session. Names below are exactly
 * the catalog in events.md — do not invent new ones.
 */

export type EventName =
  | 'app_install'
  | 'app_session_start'
  | 'app_session_end'
  | 'screen_view'
  | 'reg_start'
  | 'reg_method_tap'
  | 'reg_completed'
  | 'reg_failed'
  | 'onb_start'
  | 'onb_step_view'
  | 'onb_step_done'
  | 'onb_completed'
  | 'exercise_started'
  | 'exercise_abandoned'
  | 'exercise_completed'
  | 'cog_test_started'
  | 'cog_test_completed'
  | 'insights_view'
  | 'save_progress_prompt'
  | 'account_logout'
  | 'data_exported'
  | 'account_delete_started'
  | 'reg_code_sent'
  | 'reminder_prompt'
  | 'reminder_permission'
  | 'reminder_opened'
  | 'reminder_settings_changed';

type EventProps = Record<string, string | number | boolean>;

interface QueuedEvent {
  name: EventName;
  ts: number;
  seq: number;
  session_id: string;
  props?: EventProps;
}

const QUEUE_KEY = 'clive_events_queue';
const ANON_ID_KEY = 'clive_anon_id';
const MAX_BATCH = 100;
const FLUSH_DEBOUNCE_MS = 2500;

/** RFC-4122-ish v4 UUID. Not cryptographically strong — fine for a non-identifying anon/session id. */
function uuidv4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// session_id: a new one per cold launch and per return from background after >= 30 min
// (see lib/sessionTracker.ts, which calls startNewSession()). Module scope: fresh on each process start.
let sessionId = uuidv4();
let appVersion = 'unknown';

/** Starts a new analytics session (new session_id). Called by the session tracker only. */
export function startNewSession(): string {
  sessionId = uuidv4();
  return sessionId;
}

export function getSessionId(): string {
  return sessionId;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Continues an earlier analytics session (used when the JS bundle restarts inside the same process). */
export function restoreSession(id: string): void {
  if (UUID_RE.test(id)) sessionId = id;
}

/** App-level settings for the context of every batch (app version comes from the app config, not from code). */
export function configureEvents(opts: { appVersion?: string | null }) {
  if (opts.appVersion) appVersion = String(opts.appVersion).slice(0, 32);
}
let seqCounter = 0;
let queue: QueuedEvent[] = [];
let queueLoad: Promise<void> | null = null;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let anonIdCache: string | null = null;

let anonCreated = false;

async function getAnonId(): Promise<string> {
  if (anonIdCache) return anonIdCache;
  let id = await SecureStore.getItemAsync(ANON_ID_KEY).catch(() => null);
  if (!id) {
    id = uuidv4();
    anonCreated = true;
    await SecureStore.setItemAsync(ANON_ID_KEY, id).catch(() => undefined);
  }
  anonIdCache = id;
  return id;
}

/** The random installation id; `created` is true when this very launch made it (first launch after install). */
export async function ensureAnonId(): Promise<{ id: string; created: boolean }> {
  const id = await getAnonId();
  return { id, created: anonCreated };
}

/**
 * Loads the on-disk queue once. Every caller waits for the same load: before, a second caller returned
 * while the first was still reading, pushed its event, and the first then replaced the array with the
 * disk contents — the second event was lost. The disk contents go in front of anything already queued.
 */
function loadQueue(): Promise<void> {
  if (!queueLoad) {
    queueLoad = (async () => {
      try {
        const raw = await AsyncStorage.getItem(QUEUE_KEY);
        if (raw) {
          const stored = JSON.parse(raw) as QueuedEvent[];
          if (Array.isArray(stored)) queue = stored.concat(queue);
        }
      } catch {
        /* start with whatever is in memory */
      }
    })();
  }
  return queueLoad;
}

// Disk writes run one after another, each writing the queue as it is when the write starts, so an older
// snapshot can never land on disk after a newer one (which would resurrect already-sent events and send
// them again on the next launch).
let persistChain: Promise<void> = Promise.resolve();
function persistQueue(): Promise<void> {
  persistChain = persistChain.then(async () => {
    try {
      await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
    } catch {
      // Best-effort — losing the on-disk copy just means a restart could drop queued events.
    }
  });
  return persistChain;
}

/** Queue an event for later batched delivery. Never throws — a tracking failure must not break the app. */
export function trackEvent(name: EventName, props?: EventProps, opts?: { ts?: number; sessionId?: string; flushNow?: boolean }) {
  // Capture ts and session at call time: the queue write below is asynchronous.
  const ts = opts?.ts ?? Date.now();
  const sid = opts?.sessionId ?? sessionId;
  (async () => {
    await loadQueue();
    seqCounter += 1;
    queue.push({ name, ts, seq: seqCounter, session_id: sid, props });
    await persistQueue();
    if (opts?.flushNow) await flushEvents();
    else scheduleFlush();
  })().catch(() => undefined);
}

function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    flushEvents().catch(() => undefined);
  }, FLUSH_DEBOUNCE_MS);
}

/** Send up to MAX_BATCH queued events via RPC. Silent no-op on failure — events stay queued for the next attempt. */
let flushing = false;
let flushAgain = false;

export async function flushEvents(): Promise<void> {
  if (flushing) {
    flushAgain = true; // one flush at a time, otherwise the same batch could be sent twice
    return;
  }
  flushing = true;
  try {
    await loadQueue();
    if (!queue.length) return;

    const batch = queue.slice(0, MAX_BATCH);
    const anon_id = await getAnonId();

    const { error } = await supabase.rpc('track_events', {
      p_batch: {
        context: {
          anon_id,
          session_id: sessionId,
          platform: Platform.OS === 'web' ? 'web' : 'android',
          app_version: appVersion,
        },
        events: batch,
      },
    });

    if (error) return; // keep the batch queued, try again on the next trigger

    queue = queue.slice(batch.length);
    await persistQueue();
    if (queue.length) scheduleFlush();
  } finally {
    flushing = false;
    if (flushAgain) {
      flushAgain = false;
      scheduleFlush();
    }
  }
}
