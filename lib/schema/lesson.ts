import { z } from "zod";

/**
 * Interactive step-through lessons (docs/LEARN-COURSE.md).
 * content/course.yaml groups every concept card into modules; content/lessons/<slug>.yaml adds an
 * optional animated lesson for the concept with the same slug.
 */

const id = z.string().regex(/^[a-z0-9-]+$/, "ids are lower-case kebab");

export const CourseModuleSchema = z.strictObject({
  id,
  title: z.string().min(1),
  blurb: z.string().min(1),
  concepts: z.array(id).min(1),
});
export type CourseModule = z.infer<typeof CourseModuleSchema>;

export const CourseSchema = z.strictObject({ modules: z.array(CourseModuleSchema).min(1) });
export type Course = z.infer<typeof CourseSchema>;

export const ToneSchema = z.enum(["normal", "good", "warn", "bad"]);
export type Tone = z.infer<typeof ToneSchema>;

export const LessonNodeSchema = z.strictObject({
  id,
  /** A catalog type (icon and colour come from its category). */
  type: z.string().min(1),
  label: z.string().min(1),
  /** Small second line under the label. */
  sub: z.string().optional(),
  /** Grid position: columns and rows, fractions allowed. */
  x: z.number(),
  y: z.number(),
});
export type LessonNode = z.infer<typeof LessonNodeSchema>;

export const LessonEdgeSchema = z.strictObject({
  id,
  from: id,
  to: id,
  label: z.string().optional(),
  async: z.boolean().default(false),
  /** Manual edges only appear when a step adds them; others appear once both ends are visible. */
  manual: z.boolean().default(false),
});
export type LessonEdge = z.infer<typeof LessonEdgeSchema>;

/** Animated request dots along one edge. */
export const FlowSchema = z.strictObject({
  edge: id,
  /** Travel to → from (a response) instead of from → to. */
  back: z.boolean().default(false),
  tone: ToneSchema.default("normal"),
  dots: z.number().int().min(1).max(5).default(2),
  speed: z.enum(["slow", "normal", "fast"]).default("normal"),
});
export type Flow = z.infer<typeof FlowSchema>;

export const STEP_KINDS = [
  "setup",
  "problem",
  "insight",
  "technique",
  "tradeoff",
  "case",
  "solution",
  "recap",
] as const;
export const StepKindSchema = z.enum(STEP_KINDS);
export type StepKind = z.infer<typeof StepKindSchema>;

export const NodeStatusSchema = z.enum(["hot", "down", "focus"]);
export type NodeStatus = z.infer<typeof NodeStatusSchema>;

const BadgeSchema = z.union([
  z.string().min(1),
  z.strictObject({ text: z.string().min(1), tone: ToneSchema.default("normal") }),
]);

export const MetricSchema = z.strictObject({
  label: z.string().min(1),
  value: z.string().min(1),
  tone: ToneSchema.default("normal"),
});
export type Metric = z.infer<typeof MetricSchema>;

export const LessonStepSchema = z.strictObject({
  title: z.string().min(1),
  kind: StepKindSchema,
  /** Short markdown narration (2–4 sentences). */
  body: z.string().min(1),
  /** Node or edge ids that appear at this step (they stay until removed). */
  add: z.array(id).default([]),
  remove: z.array(id).default([]),
  flows: z.array(FlowSchema).default([]),
  status: z.record(id, NodeStatusSchema).default({}),
  badges: z.record(id, BadgeSchema).default({}),
  metrics: z.array(MetricSchema).max(4).default([]),
  /**
   * The "what changed" ledger. Start a line with "+ " (added), "~ " (changed), "! " (warning),
   * "= " (result) or "# " (note).
   */
  changes: z.array(z.string().min(1)).default([]),
  /** The one sentence to remember from this step. */
  tip: z.string().optional(),
  /** Interview stage label for mock interviews, e.g. "Stage 2 · Estimation · ~5 min". */
  stage: z.string().min(1).optional(),
  /**
   * A question the learner answers before the step is revealed. Until they reveal it, the
   * narration is hidden and the diagram stays on the previous step.
   */
  yourTurn: z.string().min(1).optional(),
});
export type LessonStep = z.infer<typeof LessonStepSchema>;

export const QuizQuestionSchema = z.strictObject({
  q: z.string().min(1),
  options: z.array(z.string().min(1)).min(2).max(4),
  /** Index into options. */
  answer: z.number().int().min(0),
  why: z.string().min(1),
});
export type QuizQuestion = z.infer<typeof QuizQuestionSchema>;

export const InterviewCornerSchema = z.strictObject({
  /** Clarifying questions worth asking before choosing this technique. */
  ask: z.array(z.string().min(1)).min(1),
  /** Lines to say out loud in the interview. */
  say: z.array(z.string().min(1)).min(1),
  followUps: z.array(z.strictObject({ q: z.string().min(1), a: z.string().min(1) })).min(2),
  /** Mistakes that cost points. */
  redFlags: z.array(z.string().min(1)).min(1),
  /** Numbers worth remembering. */
  numbers: z.array(z.string().min(1)).default([]),
});
export type InterviewCorner = z.infer<typeof InterviewCornerSchema>;

export const LessonFileSchema = z.strictObject({
  title: z.string().min(1),
  /** One-line teaser shown on the course map. */
  hook: z.string().min(1),
  minutes: z.number().int().min(1).max(60),
  learn: z.array(z.string().min(1)).min(2).max(6),
  diagram: z.strictObject({
    nodes: z.array(LessonNodeSchema).min(1),
    edges: z.array(LessonEdgeSchema).default([]),
  }),
  steps: z.array(LessonStepSchema).min(3),
  takeaways: z.array(z.string().min(1)).min(2),
  quiz: z.array(QuizQuestionSchema).min(2),
  interview: InterviewCornerSchema,
});
export type LessonFile = z.infer<typeof LessonFileSchema>;

export const LessonSchema = LessonFileSchema.extend({ slug: id });
export type Lesson = z.infer<typeof LessonSchema>;

/** What the course map needs about a lesson. */
export type LessonSummary = Pick<Lesson, "slug" | "title" | "hook" | "minutes"> & {
  steps: number;
};

/** Local-only progress through one lesson (Dexie `lessons` table). */
export const LessonProgressSchema = z.object({
  slug: z.string(),
  /** Step the learner was last on (0-based). */
  step: z.number().int().min(0),
  /** Furthest step reached. */
  maxStep: z.number().int().min(0),
  completedAt: z.number().optional(),
  /** Best quick-check result, as correct answers. */
  quizBest: z.number().int().min(0).optional(),
  quizTotal: z.number().int().min(0).optional(),
  updatedAt: z.number(),
});
export type LessonProgress = z.infer<typeof LessonProgressSchema>;

/**
 * A quick-check question the learner got wrong, scheduled for review (Dexie `quizReviews`).
 * Each correct review pushes it further out; enough correct reviews in a row retire it.
 */
export const QuizReviewSchema = z.object({
  /** `${slug}#${index}` */
  id: z.string(),
  slug: z.string(),
  index: z.number().int().min(0),
  /** Correct reviews in a row since the last miss. */
  streak: z.number().int().min(0),
  dueAt: z.number(),
  missedAt: z.number(),
  updatedAt: z.number(),
});
export type QuizReview = z.infer<typeof QuizReviewSchema>;
