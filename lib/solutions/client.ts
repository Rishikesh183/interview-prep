import { assertSolutionUser } from "@/lib/auth/solutions";
import { SolutionContentSchema, type Problem } from "@/lib/schema";

/** The server has no submission or recorded unlock for this problem. */
export class SolutionLockedError extends Error {
  constructor(message = "Submit this problem first, or use “Unlock anyway”.") {
    super(message);
    this.name = "SolutionLockedError";
  }
}

export async function fetchSolutionContent(
  problemId: string,
  expectedUserId: string,
  signal?: AbortSignal,
): Promise<Problem> {
  assertSolutionUser(expectedUserId);
  const response = await fetch(`/api/problems/${encodeURIComponent(problemId)}/solutions`, {
    cache: "no-store",
    signal,
  });
  const body = await response.json();
  assertSolutionUser(expectedUserId);
  if (response.status === 403) throw new SolutionLockedError(body.error);
  if (!response.ok) throw new Error(body.error || "Couldn't load solutions.");
  const content = SolutionContentSchema.parse(body);
  if (content.viewerId !== expectedUserId || content.problem.id !== problemId)
    throw new Error("Your session changed. Reload solutions and try again.");
  return content.problem;
}
