import { assertSolutionUser, SolutionAuthError, verifySolutionUser } from "@/lib/auth/solutions";
import { markSolutionsPeeked } from "@/lib/db/mySolutions";
import { useAttemptStore } from "@/store/attempt";

/**
 * Records "Unlock anyway" on the server. The solutions API only serves content after this or a
 * submission, and the server zeroes the next submission of this problem.
 */
async function recordUnlock(problemId: string, userId: string): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`/api/problems/${encodeURIComponent(problemId)}/unlock`, {
      method: "POST",
      cache: "no-store",
    });
  } catch {
    throw new Error("Couldn't unlock solutions. Check your connection and try again.");
  }
  const body = (await response.json().catch(() => null)) as {
    viewerId?: string;
    error?: string;
  } | null;
  if (response.status === 401) throw new SolutionAuthError();
  if (!response.ok) throw new Error(body?.error || "Couldn't unlock solutions.");
  if (body?.viewerId !== userId) throw new SolutionAuthError();
  assertSolutionUser(userId);
}

export async function unlockAttemptSolutions(
  problemId: string,
  attemptId: string,
): Promise<boolean> {
  const userId = await verifySolutionUser();
  assertSolutionUser(userId);
  const isOpen = () => {
    const { meta } = useAttemptStore.getState();
    return meta?.id === attemptId && meta.problemId === problemId && meta.status === "in_progress";
  };
  if (!isOpen()) return false;
  await recordUnlock(problemId, userId);
  if (!isOpen()) return false;
  useAttemptStore.getState().unlockSolutions();
  return true;
}

export async function unlockProblemSolutions(problemId: string): Promise<void> {
  const userId = await verifySolutionUser();
  await recordUnlock(problemId, userId);
  await markSolutionsPeeked(problemId, Date.now(), () => {
    assertSolutionUser(userId);
  });
}
