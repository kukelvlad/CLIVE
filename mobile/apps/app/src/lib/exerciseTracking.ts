/**
 * One place for exercise_started / exercise_completed / exercise_abandoned (all six games use it).
 * The tracker keeps its own state in refs, so the unmount cleanup sees the real state of the game
 * (the old per-screen cleanups captured the first render's phase and never fired).
 *
 * entry: 'menu' (first start from the menu), 'play_again' (the "Play again" button),
 *        'reminder' (first exercise after a tap on a daily reminder).
 */
import { trackEvent } from '@clive/supabase-client';
import { useEffect, useState } from 'react';

import { consumeReminderEntry } from './sessionTracker';

export type ExerciseEntry = 'menu' | 'play_again' | 'reminder';

export interface ExerciseTracker {
  /** The game really started (first round shown). Ignored if one is already running. */
  start(level: number): void;
  /** The game reached its result screen. Sent once per game. */
  complete(level: number, accuracyPct: number, durationMs: number | null): void;
  /** How far the player is (0-100); used if the screen is left early. */
  setProgress(pct: number): void;
  /** The next start() comes from "Play again". */
  markPlayAgain(): void;
}

function makeTracker(exerciseId: string): ExerciseTracker & { abandon(): void } {
  let active = false;
  let level = 1;
  let startedAt = 0;
  let progress = 0;
  let again = false;
  return {
    start(lvl) {
      if (active) return;
      active = true;
      level = lvl;
      startedAt = Date.now();
      progress = 0;
      const entry: ExerciseEntry = again ? 'play_again' : consumeReminderEntry() ? 'reminder' : 'menu';
      again = false;
      trackEvent('exercise_started', { exercise_id: exerciseId, level: lvl, entry });
    },
    complete(lvl, accuracyPct, durationMs) {
      if (!active) return;
      active = false;
      trackEvent('exercise_completed', {
        exercise_id: exerciseId,
        level: lvl,
        accuracy_pct: Math.max(0, Math.min(100, Math.round(accuracyPct))),
        duration_s: durationMs ? Math.round(durationMs / 1000) : 0,
      });
    },
    setProgress(pct) {
      progress = Math.max(0, Math.min(100, Math.round(pct)));
    },
    markPlayAgain() {
      again = true;
    },
    abandon() {
      if (!active) return;
      active = false;
      trackEvent('exercise_abandoned', {
        exercise_id: exerciseId,
        level,
        progress_pct: progress,
        duration_s: Math.round((Date.now() - startedAt) / 1000),
      });
    },
  };
}

export function useExerciseTracker(exerciseId: string): ExerciseTracker {
  const [tracker] = useState(() => makeTracker(exerciseId));
  useEffect(() => () => tracker.abandon(), [tracker]);
  return tracker;
}
