import { submissionResponse } from "@/lib/submissions/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST { problemId, attempt } → server-scored, recorded SubmissionResult. */
export function POST(req: Request) {
  return submissionResponse(req);
}
