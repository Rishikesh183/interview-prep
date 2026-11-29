"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db/dexie";
import type { LessonProgress, QuizReview } from "@/lib/schema";
import { afterAnswer, reviewId } from "./review";

/** Saves the step the learner is on; never lowers maxStep or clears completion. */
export async function saveLessonStep(slug: string, step: number): Promise<void> {
  const prev = await db().lessons.get(slug);
  await db().lessons.put({
    ...prev,
    slug,
    step,
    maxStep: Math.max(prev?.maxStep ?? 0, step),
    updatedAt: Date.now(),
  });
}

export async function completeLesson(slug: string, lastStep: number): Promise<void> {
  const prev = await db().lessons.get(slug);
  await db().lessons.put({
    ...prev,
    slug,
    step: lastStep,
    maxStep: lastStep,
    completedAt: prev?.completedAt ?? Date.now(),
    updatedAt: Date.now(),
  });
}

/** Keeps the best quick-check score. */
export async function saveQuizScore(slug: string, correct: number, total: number): Promise<void> {
  const prev = await db().lessons.get(slug);
  await db().lessons.put({
    slug,
    step: prev?.step ?? 0,
    maxStep: prev?.maxStep ?? 0,
    ...prev,
    quizBest: Math.max(prev?.quizBest ?? 0, correct),
    quizTotal: total,
    updatedAt: Date.now(),
  });
}

export async function resetLesson(slug: string): Promise<void> {
  await db().lessons.delete(slug);
}

export function useLessonProgress(slug: string): LessonProgress | undefined | null {
  // null while loading, undefined when there is no row yet.
  return useLiveQuery(() => db().lessons.get(slug), [slug], null);
}

export function useAllLessonProgress(): Record<string, LessonProgress> | null {
  return useLiveQuery(
    async () => Object.fromEntries((await db().lessons.toArray()).map((p) => [p.slug, p])),
    [],
    null,
  );
}

/** Schedules (or retires) a quick-check question for review after an answer. */
export async function recordQuizAnswer(slug: string, index: number, correct: boolean) {
  const id = reviewId(slug, index);
  const prev = await db().quizReviews.get(id);
  const next = afterAnswer(prev, slug, index, correct, Date.now());
  if (next) await db().quizReviews.put(next);
  else if (prev) await db().quizReviews.delete(id);
}

export function useQuizReviews(): QuizReview[] | null {
  return useLiveQuery(() => db().quizReviews.toArray(), [], null);
}
