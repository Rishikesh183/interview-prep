import { SubmissionAuthError } from "@/lib/auth/submission";
import { SubmissionResultSchema, type Attempt, type SubmissionResult } from "@/lib/schema";

/** Sends a design to be scored and recorded by the server; rejects a response for anyone else. */
export async function requestSubmission(
  attempt: Attempt,
  expectedUserId: string,
): Promise<SubmissionResult> {
  let response: Response;
  try {
    response = await fetch("/api/submissions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ problemId: attempt.problemId, attempt }),
      cache: "no-store",
    });
  } catch {
    throw new Error("Couldn't submit. Check your connection and try again. Your draft is saved.");
  }
  const body: unknown = await response.json().catch(() => null);
  if (response.status === 401) throw new SubmissionAuthError();
  if (!response.ok) {
    const message = (body as { error?: unknown } | null)?.error;
    throw new Error(typeof message === "string" ? message : "Couldn't submit. Please try again.");
  }
  const result = SubmissionResultSchema.parse(body);
  if (result.viewerId !== expectedUserId || result.problemId !== attempt.problemId)
    throw new SubmissionAuthError("Your session changed. Your draft is saved; submit again.");
  return result;
}
