/**
 * Usage-session analytics (CLI-19, see /workspace/clive-stage-c/cli17-analytics/spec.md).
 *
 *  - app_session_start: on a cold start AND when the app comes back from the background after
 *    >= 30 minutes. Each of those gets a new session_id (events.ts). Coming back sooner continues
 *    the same session. Props: cold, from_reminder (+ reminder_kind).
 *  - app_session_end: every time the app goes to the background; duration_s is the time spent in
 *    the foreground since the app was last opened/resumed, so the sum over one session_id is the
 *    time in the app (a short permission dialog or the Google browser also count as "background").
 *  - app_install: once, on the first launch after installation (the random installation id is new).
 *  - reminder_opened: the user tapped a daily reminder (deduplicated by notification id).
 *
 * No personal data: only random ids, counters and fixed labels.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { configureEvents, ensureAnonId, flushEvents, getSessionId, restoreSession, startNewSession, trackEvent } from '@clive/supabase-client';
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { AppState, Platform } from 'react-native';

const SESSION_GAP_MS = 30 * 60 * 1000;
const MAX_SEGMENT_S = 6 * 60 * 60;
/** How long after a tap on a reminder the first exercise still counts as entry = 'reminder'. */
const REMINDER_ENTRY_MS = 10 * 60 * 1000;
/** Wait a moment before writing app_session_start, so a reminder tap that opened the app can be attached. */
const START_DELAY_MS = 700;
const INSTALL_KEY = 'clive_install_tracked_v1';
/**
 * Cold-start guard across JS restarts inside one process (e.g. the Android activity is re-created and the
 * JS bundle runs again: module variables and globalThis start empty, AsyncStorage does not).
 * Stored: "<session_id>|<ts>" of the last cold app_session_start. A second cold start within
 * COLD_DUP_WINDOW_MS is treated as a JS restart: it is not sent, and the analytics session_id of the
 * first cold start is restored so later events stay in that session.
 */
const COLD_KEY = 'clive_last_cold_session_v1';
const COLD_DUP_WINDOW_MS = 10 * 1000;

// Process-wide guard (not module-level): if the JS bundle ever evaluates this module twice in one
// process, the second copy must not start a second tracker / second cold-start event.
const g = globalThis as unknown as { __cliveSessionTrackerWired?: boolean };
let fgSince: number | null = null;
let bgAt: number | null = null;
let lastReminder: { kind: string; at: number; entryUsed: boolean } | null = null;
const handledReminders = new Set<string>();

/** "1.0.0 (3)": version name + native build number (versionCode), so builds of the same version differ. Max 32 chars. */
function appVersion(): string | null {
  const name = Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? null;
  const build =
    Application.nativeBuildVersion ??
    (Constants.expoConfig?.android?.versionCode != null ? String(Constants.expoConfig.android.versionCode) : null);
  if (!name) return null;
  return (build ? `${name} (${build})` : name).slice(0, 32);
}

/** A tap on a daily reminder (cold start or from the background). Safe to call twice for the same notification. */
export function noteReminderOpened(notificationId: string, kind?: string) {
  if (handledReminders.has(notificationId)) return;
  handledReminders.add(notificationId);
  const k = kind || 'unknown';
  lastReminder = { kind: k, at: Date.now(), entryUsed: false };
  trackEvent('reminder_opened', { reminder_kind: k });
}

/** True once after a recent reminder tap: the next exercise was opened from the reminder. */
export function consumeReminderEntry(): boolean {
  if (!lastReminder || lastReminder.entryUsed) return false;
  if (Date.now() - lastReminder.at > REMINDER_ENTRY_MS) return false;
  lastReminder.entryUsed = true;
  return true;
}

let coldDecision: Promise<boolean> | null = null;

/** True when this cold start should be sent (it is not a repeat of a cold start a few seconds ago). */
function shouldSendColdStart(ts: number): Promise<boolean> {
  if (!coldDecision) {
    coldDecision = (async () => {
      try {
        const raw = await AsyncStorage.getItem(COLD_KEY);
        if (raw) {
          const [sid, t] = raw.split('|');
          const prev = Number(t);
          if (sid && Number.isFinite(prev) && ts - prev >= 0 && ts - prev < COLD_DUP_WINDOW_MS) {
            restoreSession(sid);
            return false;
          }
        }
        await AsyncStorage.setItem(COLD_KEY, `${getSessionId()}|${ts}`);
        return true;
      } catch {
        return true; // when unsure, count the cold start
      }
    })();
  }
  return coldDecision;
}

function emitSessionStart(ts: number, cold: boolean) {
  setTimeout(async () => {
    if (cold && !(await shouldSendColdStart(ts))) return;
    const fromReminder = !!lastReminder && lastReminder.at >= ts - 3000;
    trackEvent(
      'app_session_start',
      fromReminder ? { cold, from_reminder: true, reminder_kind: lastReminder!.kind } : { cold, from_reminder: false },
      { ts }
    );
  }, START_DELAY_MS);
}

async function trackInstallOnce(ts: number) {
  try {
    const { created } = await ensureAnonId();
    const done = await AsyncStorage.getItem(INSTALL_KEY);
    if (done) return;
    await AsyncStorage.setItem(INSTALL_KEY, '1');
    // Only a brand-new installation: users who update from an earlier build already have an installation id.
    if (created) trackEvent('app_install', undefined, { ts: ts - 1 });
  } catch {
    /* analytics must never break the app */
  }
}

function onBackground() {
  const now = Date.now();
  if (fgSince !== null) {
    const dur = Math.max(0, Math.min(MAX_SEGMENT_S, Math.round((now - fgSince) / 1000)));
    trackEvent('app_session_end', { duration_s: dur }, { ts: now, flushNow: true });
  }
  fgSince = null;
  bgAt = now;
}

function onForeground() {
  if (bgAt === null) return;
  const now = Date.now();
  const gap = now - bgAt;
  bgAt = null;
  fgSince = now;
  if (gap >= SESSION_GAP_MS) {
    startNewSession();
    emitSessionStart(now, false);
  }
  flushEvents().catch(() => undefined);
}

/** Called once from the root layout. */
export function initSessionTracking() {
  if (g.__cliveSessionTrackerWired || Platform.OS === 'web') return;
  g.__cliveSessionTrackerWired = true;
  configureEvents({ appVersion: appVersion() });
  const ts = Date.now();
  fgSince = ts;
  trackInstallOnce(ts);
  emitSessionStart(ts, true);
  AppState.addEventListener('change', (st) => {
    if (st === 'background') onBackground();
    else if (st === 'active') onForeground();
  });
}
