import { saveAttempt } from "@/lib/db/attempts";
import { assertSubmissionUser, verifySubmissionUser } from "@/lib/auth/submission";
import { forfeitsPoints } from "@/lib/db/mySolutions";
import { recordResult } from "@/lib/db/progress";
import { requestSubmission } from "@/lib/submissions/client";
import { computePoints, type PointsBreakdown } from "@/lib/points";
import type { Problem } from "@/lib/schema";
import { runAttemptTests } from "@/lib/tests/context";
import { scoreTests } from "@/lib/tests/score";
import { isReadOnly, snapshotAttempt, useAttemptStore } from "@/store/attempt";

/** Runs the problem's tests against the current attempt and stores the result. */
export function runTestsNow(problem: Problem, { force = false } = {}) {
  const store = useAttemptStore.getState();
  if (isReadOnly(store.meta) && !force) return;
  const attempt = snapshotAttempt();
  if (attempt) store.setTestRun(runAttemptTests(problem, attempt));
}

/** Points the current attempt would earn if submitted now (from the last test run). */
export function pointsIfSubmitted(problem: Problem): PointsBreakdown | null {
  const meta = useAttemptStore.getState().meta;
  if (!meta?.testRun) return null;
  return computePoints({
    difficulty: problem.difficulty,
    ratio: scoreTests(problem.tests, meta.testRun.results).ratio,
    hintsUsed: meta.hintsRevealed,
    solutionViewedBeforeSubmit: meta.solutionViewedBeforeSubmit,
  });
}

/**
 * Final test run → server scores and records the design → lock the attempt → fold into the
 * local best-so-far. Points always come from the server, never from this browser.
 */
export async function submitAttempt(problem: Problem): Promise<PointsBreakdown | null> {
  const expectedId = useAttemptStore.getState().meta?.id;
  const userId = await verifySubmissionUser();
  const current = useAttemptStore.getState().meta;
  if (!expectedId || current?.id !== expectedId || current.problemId !== problem.id) return null;
  runTestsNow(problem);
  const attempt = snapshotAttempt();
  if (!attempt?.testRun || attempt.status !== "in_progress") return null;
  // The solutions page may have been opened (in another tab) since this attempt was loaded.
  const forfeit = await forfeitsPoints(attempt);
  assertSubmissionUser(userId);
  const meta = useAttemptStore.getState().meta;
  if (!meta?.testRun || meta.status !== "in_progress" || meta.id !== attempt.id) return null;
  const server = await requestSubmission(
    { ...attempt, solutionViewedBeforeSubmit: forfeit || meta.solutionViewedBeforeSubmit },
    userId,
  );
  assertSubmissionUser(userId);
  const latest = useAttemptStore.getState().meta;
  if (latest?.id !== attempt.id || latest.status !== "in_progress") return null;
  if (server.forfeited && !latest.solutionViewedBeforeSubmit)
    useAttemptStore.getState().unlockSolutions();
  useAttemptStore.getState().setTestRun({ ranAt: Date.now(), results: server.results });
  useAttemptStore.getState().submit(server.points);
  // Written now rather than by the debounced autosave: a submit must survive leaving the page.
  const submitted = snapshotAttempt();
  if (submitted)
    await saveAttempt(
      submitted,
      userId,
      () => useAttemptStore.getState().meta?.id === submitted.id,
    );
  await recordResult({
    problemId: problem.id,
    points: server.points,
    ratio: server.ratio,
    solved: server.solved,
    at: Date.now(),
  });
  return {
    points: server.points,
    base: server.base,
    ratio: server.ratio,
    hintMultiplier: server.hintMultiplier,
    forfeited: server.forfeited,
  };
}
