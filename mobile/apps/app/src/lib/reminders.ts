/**
 * Daily training reminder (Этап 3, PRODUCT_PLAN.md) — LOCAL notifications only.
 * Nothing goes to a server and no push service is used: the phone itself shows
 * the reminder at the chosen time (expo-notifications local scheduling).
 *
 * Instead of one repeating alarm we plan the next 14 days as one-off reminders and
 * re-plan whenever the app starts, a session is finished or the settings change. That lets us:
 *  - skip today once the user has already trained today;
 *  - protect a streak ("Keep your 5-day streak going") when the streak is 2+ days;
 *  - change the tone after missed days (1 day: gentle; 3+ days: "your progress is saved";
 *    7+ days: a fresh reason — the Cognitive Age check-in). Calm wording, no pressure.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { supabase, trackEvent } from '@clive/supabase-client';

import { computeStreak } from './analytics';
import { loadProgress, onSessionRecorded } from './progress';

const PREFS_KEY = 'clive_reminder_prefs_v1';
export const REMINDER_CHANNEL = 'daily-reminder';
const DAYS_AHEAD = 14;

export interface ReminderPrefs {
  enabled: boolean;
  hour: number;
  minute: number;
  /** True once we've offered the reminder (home prompt) or the user touched the setting. */
  asked: boolean;
}

const DEFAULT_PREFS: ReminderPrefs = { enabled: false, hour: 10, minute: 0, asked: false };

let prefs: ReminderPrefs = DEFAULT_PREFS;
let hydrated = false;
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
const snapshot = () => (hydrated ? prefs : null);

export function useReminderPrefs(): ReminderPrefs | null {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

export async function hydrateReminderPrefs(): Promise<ReminderPrefs> {
  if (hydrated) return prefs;
  try {
    const raw = await AsyncStorage.getItem(PREFS_KEY);
    if (raw) prefs = { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<ReminderPrefs>) };
  } catch {
    /* keep defaults */
  }
  hydrated = true;
  emit();
  return prefs;
}

async function savePrefs(next: ReminderPrefs) {
  prefs = next;
  hydrated = true;
  emit();
  await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(next)).catch(() => undefined);
}

export function formatTime(hour: number, minute: number): string {
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, {
    name: 'Daily reminder',
    description: 'A gentle daily reminder to practise',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250],
    showBadge: false,
  });
}

export type PermissionState = 'granted' | 'denied' | 'undetermined';

export async function getPermissionState(): Promise<PermissionState> {
  try {
    const p = await Notifications.getPermissionsAsync();
    if (p.granted) return 'granted';
    return p.canAskAgain ? 'undetermined' : 'denied';
  } catch {
    return 'undetermined';
  }
}

/** Asks for POST_NOTIFICATIONS (Android 13+) if needed. The channel must exist first, or Android won't show the dialog. */
async function ensurePermission(): Promise<boolean> {
  await ensureChannel().catch(() => undefined);
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  if (!cur.canAskAgain) return false;
  const req = await Notifications.requestPermissionsAsync();
  return !!req.granted;
}

/** Turn reminders on/off. Returns false if the user (or the system) refused the permission. */
export type ReminderSource = 'home' | 'settings';

/**
 * Turn reminders on/off. Returns false if the user (or the system) refused the permission.
 * Analytics (no personal data): reminder_permission (system dialog result), reminder_prompt
 * (accepted / enabled / disabled) and reminder_settings_changed (enabled on/off; also fired when the time
 * is changed, but the time itself is not sent: the privacy policy says reminder times stay on the device). `source` says
 * where the user did it: the home-screen offer or Settings.
 */
export async function setRemindersEnabled(on: boolean, source: ReminderSource = 'settings'): Promise<boolean> {
  await hydrateReminderPrefs();
  const wasEnabled = prefs.enabled;
  if (!on) {
    await savePrefs({ ...prefs, enabled: false, asked: true });
    await refreshReminders();
    trackEvent('reminder_prompt', { action: 'disabled', source });
    if (wasEnabled) trackEvent('reminder_settings_changed', { enabled: false, source });
    return true;
  }
  const hadPermission = (await getPermissionState().catch((): PermissionState => 'undetermined')) === 'granted';
  const ok = await ensurePermission().catch(() => false);
  if (!hadPermission) trackEvent('reminder_permission', { result: ok ? 'granted' : 'denied' });
  await savePrefs({ ...prefs, enabled: ok, asked: true });
  await refreshReminders();
  if (ok) {
    trackEvent('reminder_prompt', { action: source === 'home' ? 'accepted' : 'enabled', source });
    if (!wasEnabled) trackEvent('reminder_settings_changed', { enabled: true, source });
  }
  return ok;
}

/** The user dismissed the home-screen offer ("Not now"). */
export async function markReminderAsked(source: ReminderSource = 'home') {
  await hydrateReminderPrefs();
  const first = !prefs.asked;
  await savePrefs({ ...prefs, asked: true });
  if (first) trackEvent('reminder_prompt', { action: 'declined', source });
}

export async function setReminderTime(hour: number, minute: number) {
  await hydrateReminderPrefs();
  const changed = hour !== prefs.hour || minute !== prefs.minute;
  await savePrefs({ ...prefs, hour, minute, asked: true });
  await refreshReminders();
  if (changed) trackEvent('reminder_settings_changed', { enabled: prefs.enabled, source: 'settings' });
}

function dayStart(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
const DAY = 24 * 60 * 60 * 1000;

/** kind = fixed label of the wording (analytics: reminder_opened.reminder_kind, app_session_start.reminder_kind). */
function copyFor(gapDays: number | null, streak: number): { title: string; body: string; kind: string } {
  if (gapDays === null) return { title: 'Time for your CLIVE session', body: 'A few calm minutes of memory and attention practice.', kind: 'daily' };
  if (gapDays <= 1) {
    if (streak >= 2) return { title: `Keep your ${streak}-day streak going`, body: "A few minutes today keeps it alive. There's still time.", kind: 'streak' };
    return { title: 'Time for your CLIVE session', body: 'A few calm minutes of memory and attention practice.', kind: 'daily' };
  }
  if (gapDays === 2) return { title: 'Ready when you are', body: 'A short session takes about five minutes. Your levels are saved.', kind: 'gentle' };
  if (gapDays < 7) return { title: 'Your progress is saved', body: 'Pick up where you left off. Your exercises are waiting for you.', kind: 'saved' };
  return { title: 'Something new to try', body: 'Take the 60-second Cognitive Age check-in, or play your favourite exercise.', kind: 'new' };
}

let refreshing: Promise<void> | null = null;

/** Re-plans all reminders from the current settings and sessions. Safe to call often. */
export function refreshReminders(): Promise<void> {
  if (refreshing) return refreshing.then(() => refreshInner());
  refreshing = refreshInner().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function refreshInner() {
  if (Platform.OS === 'web') return;
  await hydrateReminderPrefs();
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    return;
  }
  if (!prefs.enabled) return;
  const { data: sess } = await supabase.auth.getSession();
  if (!sess.session?.user) return; // signed out — no reminders
  if ((await getPermissionState()) !== 'granted') return;
  await ensureChannel().catch(() => undefined);

  const rows = await loadProgress().catch(() => []);
  const now = new Date();
  const today = dayStart(now);
  const lastPlayed = rows.length ? dayStart(new Date(rows[rows.length - 1].played_at)) : null;
  const trainedToday = !!lastPlayed && lastPlayed.getTime() === today.getTime();
  const streak = computeStreak(rows);

  for (let d = 0; d < DAYS_AHEAD; d++) {
    const when = new Date(today.getTime() + d * DAY);
    when.setHours(prefs.hour, prefs.minute, 0, 0);
    if (when.getTime() <= now.getTime() + 30 * 1000) continue;
    if (d === 0 && trainedToday) continue; // already trained today — no nudge needed
    const gap = lastPlayed ? Math.round((dayStart(when).getTime() - lastPlayed.getTime()) / DAY) : null;
    const { title, body, kind } = copyFor(gap, streak);
    try {
      await Notifications.scheduleNotificationAsync({
        content: { title, body, data: { url: '/', kind } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: REMINDER_CHANNEL },
      });
    } catch (e) {
      console.warn('[CLIVE] reminder schedule failed', e);
      return;
    }
  }
}

let wired = false;
/** Called once from the root layout. */
export function initReminders() {
  if (wired || Platform.OS === 'web') return;
  wired = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  onSessionRecorded(() => {
    refreshReminders().catch(() => undefined);
  });
  hydrateReminderPrefs()
    .then(() => refreshReminders())
    .catch(() => undefined);
}
