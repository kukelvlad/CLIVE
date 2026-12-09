/**
 * Session-complete headline + stars, kept consistent with the score so a low
 * score is never praised ("Well done" with 1 star at 0/6 was misleading).
 * Stars: ≥90% → 3, ≥60% → 2, ≥30% → 1, below → 0.
 */
export interface SessionFeedback {
  stars: 0 | 1 | 2 | 3;
  headline: string;
  /** Short encouraging line, shown under the headline. */
  note: string;
}

export function sessionFeedback(pct: number, name?: string): SessionFeedback {
  const who = name ? `, ${name}` : '';
  if (pct >= 90) return { stars: 3, headline: `Excellent${who}`, note: 'A great result — keep it up.' };
  if (pct >= 60) return { stars: 2, headline: `Well done${who}`, note: 'A solid session. Practice makes it easier.' };
  if (pct >= 30) return { stars: 1, headline: `Good effort${who}`, note: 'You are building the habit — play again whenever you like.' };
  return { stars: 0, headline: `Thanks for practising${who}`, note: 'This one was tricky. Every session helps — try again when you are ready.' };
}
