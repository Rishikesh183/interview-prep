import { describe, expect, it } from "vitest";
import { afterAnswer, isDue, REVIEW_INTERVALS_DAYS, reviewId } from "./review";

const DAY = 24 * 60 * 60 * 1000;

describe("quiz review scheduling", () => {
  it("a miss is due immediately with a fresh streak", () => {
    const r = afterAnswer(undefined, "cdn", 2, false, 1000)!;
    expect(r).toMatchObject({ id: reviewId("cdn", 2), streak: 0, dueAt: 1000, missedAt: 1000 });
    expect(isDue(r, 1000)).toBe(true);
  });

  it("a correct answer to a question never missed keeps nothing", () => {
    expect(afterAnswer(undefined, "cdn", 0, true, 0)).toBeNull();
  });

  it("correct reviews push the next review out, then retire it", () => {
    let r = afterAnswer(undefined, "cdn", 1, false, 0);
    let now = 0;
    for (const days of REVIEW_INTERVALS_DAYS) {
      r = afterAnswer(r!, "cdn", 1, true, now);
      expect(r!.dueAt).toBe(now + days * DAY);
      expect(isDue(r!, now)).toBe(false);
      now = r!.dueAt;
    }
    expect(afterAnswer(r!, "cdn", 1, true, now)).toBeNull();
  });

  it("a miss during review resets the streak", () => {
    const first = afterAnswer(undefined, "cdn", 1, false, 0)!;
    const better = afterAnswer(first, "cdn", 1, true, 10)!;
    const missed = afterAnswer(better, "cdn", 1, false, 20)!;
    expect(missed.streak).toBe(0);
    expect(missed.dueAt).toBe(20);
  });
});
