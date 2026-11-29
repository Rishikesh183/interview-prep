import type { QuizReview } from "@/lib/schema";

const DAY = 24 * 60 * 60 * 1000;

/** Days until the next review after 1, 2, 3 correct answers in a row; one more retires it. */
export const REVIEW_INTERVALS_DAYS = [1, 3, 7] as const;

export const reviewId = (slug: string, index: number) => `${slug}#${index}`;

/**
 * The review record after answering a quick-check question, or null when there is nothing to
 * keep: a correct answer to a question never missed, or a question that has been answered
 * correctly enough times in a row to retire.
 */
export function afterAnswer(
  prev: QuizReview | undefined,
  slug: string,
  index: number,
  correct: boolean,
  now: number,
): QuizReview | null {
  if (!correct) {
    return {
      id: reviewId(slug, index),
      slug,
      index,
      streak: 0,
      dueAt: now,
      missedAt: now,
      updatedAt: now,
    };
  }
  if (!prev) return null;
  const streak = prev.streak + 1;
  if (streak > REVIEW_INTERVALS_DAYS.length) return null;
  return { ...prev, streak, dueAt: now + REVIEW_INTERVALS_DAYS[streak - 1] * DAY, updatedAt: now };
}

export const isDue = (r: QuizReview, now: number) => r.dueAt <= now;
