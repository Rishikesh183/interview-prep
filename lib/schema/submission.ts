import { z } from "zod";
import { AttemptSchema, TestResultSchema } from "./attempt";

/** POST /api/submissions: the design to score. The server re-runs the tests itself. */
export const SubmissionRequestSchema = z.object({
  problemId: z.string().min(1),
  attempt: AttemptSchema,
});

/** What `record_submission` returns: the server's best result after this submission. */
export const RecordedSubmissionSchema = z.object({
  forfeited: z.boolean(),
  best_points: z.number().int().nonnegative(),
  best_ratio: z.number().min(0).max(1),
  solved_at: z.string().nullable(),
});

export const SubmissionResultSchema = z.object({
  viewerId: z.string().uuid(),
  problemId: z.string(),
  points: z.number().int().nonnegative(),
  base: z.number().int().positive(),
  ratio: z.number().min(0).max(1),
  hintMultiplier: z.number().min(0).max(1),
  forfeited: z.boolean(),
  solved: z.boolean(),
  results: z.array(TestResultSchema),
  progress: z.object({
    bestPoints: z.number().int().nonnegative(),
    bestRatio: z.number().min(0).max(1),
    solvedAt: z.number().optional(),
  }),
});
export type SubmissionResult = z.infer<typeof SubmissionResultSchema>;
