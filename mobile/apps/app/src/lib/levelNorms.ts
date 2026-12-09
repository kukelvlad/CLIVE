/**
 * ⚠ PLACEHOLDER NORMS — not real data.
 *
 * PRODUCT_PLAN.md (Этап 2, "Статистика и сравнение с возрастной группой") asks for
 * "Your working memory level: 6 — above average for your age group (average: 4)".
 * No per-exercise age norms exist yet in the code, the web prototype or the specs
 * (only the illustrative cognitive-age curve). These values are hand-picked
 * placeholders so the Progress screen can be built and tested; replace them with
 * real averages from `sessions` (by profiles.age_group) once there is enough data.
 *
 * They describe a typical GAME LEVEL in this app, not any medical measure.
 */
import type { ExerciseId } from '@clive/exercises';

export const NORMS_ARE_PLACEHOLDER = true;

/** The norms above are placeholders, so the age comparison is not rendered anywhere. Flip to true only with real data. */
export const SHOW_AGE_NORMS = false;

export const AGE_GROUP_LABELS = ['55–59', '60–64', '65–69', '70–74', '75–79', '80+'] as const;
export type AgeGroupLabel = (typeof AGE_GROUP_LABELS)[number];

/** Typical level per exercise, per age group (index matches AGE_GROUP_LABELS). */
export const TYPICAL_LEVEL: Record<ExerciseId, number[]> = {
  shopping: [4, 4, 3, 3, 2, 2],
  odd: [3, 3, 3, 2, 2, 2],
  yesterday: [3, 2, 2, 2, 2, 1],
  chain: [3, 3, 3, 2, 2, 2],
  pairs: [2, 2, 2, 2, 1, 1],
  route: [2, 1, 1, 1, 1, 1],
};

export function ageGroupIndex(ageNum: number | undefined, label?: string): number {
  const byLabel = label ? AGE_GROUP_LABELS.indexOf(label as AgeGroupLabel) : -1;
  if (byLabel >= 0) return byLabel;
  const a = ageNum || 65;
  if (a < 60) return 0;
  if (a < 65) return 1;
  if (a < 70) return 2;
  if (a < 75) return 3;
  if (a < 80) return 4;
  return 5;
}

export function typicalLevel(id: ExerciseId, groupIdx: number): number {
  return TYPICAL_LEVEL[id][Math.max(0, Math.min(5, groupIdx))];
}
