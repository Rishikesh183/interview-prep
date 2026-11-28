import { computePoints } from "@/lib/points";
import type { Attempt, Problem } from "@/lib/schema";
import { designContext } from "@/lib/tests/context";
import { runTests } from "@/lib/tests/engine";
import { scoreTests } from "@/lib/tests/score";

/**
 * Scores a design exactly as a submission is scored. Runs on the server for recorded points;
 * the browser uses the same function only to preview them.
 */
export function scoreSubmission(problem: Problem, attempt: Attempt, forfeited: boolean) {
  const results = runTests(problem.tests, designContext(attempt));
  const score = scoreTests(problem.tests, results);
  const breakdown = computePoints({
    difficulty: problem.difficulty,
    ratio: score.ratio,
    // Hints come from the attempt; a problem never has more than its own hints.
    hintsUsed: Math.min(attempt.hintsRevealed, problem.hints.length),
    solutionViewedBeforeSubmit: forfeited,
  });
  return { results, score, breakdown };
}
