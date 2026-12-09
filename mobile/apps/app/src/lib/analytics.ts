/** Shared helpers for Insights/Profile — ported 1:1 from web's data-helper functions (index.html). */

export interface SessionRow {
  exercise_id: string;
  score: number;
  total: number;
  played_at: string;
}

export function pct(score: number, total: number): number {
  return total > 0 ? Math.round((score / total) * 100) : 0;
}

/** Longest run of consecutive calendar days (ending today or yesterday — today not having a session yet doesn't break the streak). */
export function computeStreak(sessions: SessionRow[]): number {
  if (!sessions.length) return 0;
  const days = new Set(sessions.map((s) => new Date(s.played_at).toDateString()));
  let streak = 0;
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  if (!days.has(cursor.toDateString())) cursor.setDate(cursor.getDate() - 1);
  while (days.has(cursor.toDateString())) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export interface Bucket {
  label: string;
  start: Date;
  end: Date;
}

/** Day buckets (7-day range) or weekly buckets (30-day range) for the trend chart. */
export function buildBuckets(range: 7 | 30): Bucket[] {
  const now = new Date();
  const buckets: Bucket[] = [];
  if (range === 7) {
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      d.setHours(0, 0, 0, 0);
      const end = new Date(d);
      end.setHours(23, 59, 59, 999);
      buckets.push({ label: d.toLocaleDateString('en-US', { weekday: 'short' }), start: d, end });
    }
  } else {
    for (let i = 4; i >= 0; i--) {
      const end = new Date(now);
      end.setDate(end.getDate() - i * 7);
      end.setHours(23, 59, 59, 999);
      const start = new Date(end);
      start.setDate(start.getDate() - 6);
      start.setHours(0, 0, 0, 0);
      buckets.push({ label: `${start.getMonth() + 1}/${start.getDate()}`, start, end });
    }
  }
  return buckets;
}
