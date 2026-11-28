import "server-only";
import { getProblem } from "@/lib/problems/load";
import {
  RecordedSubmissionSchema,
  SubmissionRequestSchema,
  type SubmissionResult,
} from "@/lib/schema";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { supabaseServer } from "@/lib/supabase/server";
import { scoreSubmission } from "./score";

/** Designs are small; anything larger is not a real submission. */
const MAX_BODY_BYTES = 1_048_576;

const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
  });

/**
 * Scores a submission on the server and records it. Browsers cannot write progress, so the
 * leaderboard only ever sees points computed here from the submitted design.
 */
export async function submissionResponse(req: Request): Promise<Response> {
  if (!isSupabaseConfigured) return json({ error: "Sign-in must be configured to submit." }, 503);
  const text = await req.text().catch(() => "");
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES)
    return json({ error: "This design is too large to submit." }, 413);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json({ error: "Invalid submission." }, 400);
  }
  const parsed = SubmissionRequestSchema.safeParse(body);
  if (!parsed.success || parsed.data.attempt.problemId !== parsed.data.problemId)
    return json({ error: "Invalid submission." }, 400);
  const problem = getProblem(parsed.data.problemId);
  if (!problem) return json({ error: "Unknown problem." }, 404);

  try {
    const client = await supabaseServer();
    const identity = client ? await client.auth.getUser() : null;
    if (!identity || identity.error || !identity.data.user)
      return json({ error: "Sign in to submit this attempt. Your draft is saved." }, 401);
    const admin = supabaseAdmin();
    if (!admin)
      return json({ error: "Submissions are temporarily unavailable. Your draft is saved." }, 503);

    const { attempt } = parsed.data;
    const claimed = scoreSubmission(problem, attempt, attempt.solutionViewedBeforeSubmit);
    const { data, error } = await admin.rpc("record_submission", {
      p_user: identity.data.user.id,
      p_problem_id: problem.id,
      p_points: claimed.breakdown.points,
      p_ratio: claimed.score.ratio,
      p_solved: claimed.score.solved,
      p_forfeited: attempt.solutionViewedBeforeSubmit,
    });
    if (error) {
      console.error("Recording a submission failed", { code: error.code });
      return json({ error: "Couldn't record this submission. Your draft is saved." }, 503);
    }
    const recorded = RecordedSubmissionSchema.parse(data);
    // The server may know about an "Unlock anyway" the browser doesn't (another device).
    const final = recorded.forfeited ? scoreSubmission(problem, attempt, true) : claimed;
    const result: SubmissionResult = {
      viewerId: identity.data.user.id,
      problemId: problem.id,
      points: final.breakdown.points,
      base: final.breakdown.base,
      ratio: final.breakdown.ratio,
      hintMultiplier: final.breakdown.hintMultiplier,
      forfeited: final.breakdown.forfeited,
      solved: final.score.solved,
      results: final.results,
      progress: {
        bestPoints: recorded.best_points,
        bestRatio: recorded.best_ratio,
        ...(recorded.solved_at ? { solvedAt: Date.parse(recorded.solved_at) } : {}),
      },
    };
    return json(result);
  } catch {
    return json({ error: "Couldn't submit. Check your connection and try again." }, 503);
  }
}
