import Dexie, { type EntityTable } from "dexie";
import { z } from "zod";
import {
  ApiEndpointSchema,
  GraphSchema,
  EntitySchema,
  type Attempt,
  type MySolution,
  type Progress,
  type LocalDraft,
  type LessonProgress,
  type QuizReview,
} from "@/lib/schema";

export const SandboxContentSchema = z.object({
  graph: GraphSchema,
  apis: z.array(ApiEndpointSchema).default([]),
  entities: z.array(EntitySchema).optional(),
});
export type SandboxContent = z.infer<typeof SandboxContentSchema>;

/**
 * A free-practice canvas not tied to a problem. The first one has id "default"; rows saved before
 * sandboxes had names lack `name` and `createdAt`.
 */
export type SandboxRow = SandboxContent & {
  id: string;
  name?: string;
  createdAt?: number;
  updatedAt: number;
};

/** Legacy attempt-sync metadata retained for compatibility; history is now local-only. */
export type SyncStateRow = { id: string; syncedUpdatedAt: number };
/** Legacy attempt tombstones; new local history deletions never enqueue remote work. */
export type TombstoneRow = { id: string; deletedAt: number };
export type MetaRow = { key: string; value: string };

class ArenaDB extends Dexie {
  sandbox!: EntityTable<SandboxRow, "id">;
  attempts!: EntityTable<Attempt, "id">;
  syncState!: EntityTable<SyncStateRow, "id">;
  tombstones!: EntityTable<TombstoneRow, "id">;
  meta!: EntityTable<MetaRow, "key">;
  progress!: EntityTable<Progress, "problemId">;
  mySolutions!: EntityTable<MySolution, "id">;
  drafts!: EntityTable<LocalDraft, "id">;
  /** Learn tab: step-through lesson progress (local only). */
  lessons!: EntityTable<LessonProgress, "slug">;
  /** Learn tab: missed quick-check questions scheduled for review (local only). */
  quizReviews!: EntityTable<QuizReview, "id">;

  constructor() {
    super("sysdesign-arena");
    this.version(1).stores({ sandbox: "id, updatedAt" });
    this.version(2).stores({
      sandbox: "id, updatedAt",
      attempts: "id, problemId, startedAt, updatedAt, status",
    });
    this.version(3).stores({
      sandbox: "id, updatedAt",
      attempts: "id, problemId, startedAt, updatedAt, status",
      syncState: "id",
      tombstones: "id",
      meta: "key",
    });
    this.version(4).stores({
      sandbox: "id, updatedAt",
      attempts: "id, problemId, startedAt, updatedAt, status",
      syncState: "id",
      tombstones: "id",
      meta: "key",
      progress: "problemId",
    });
    this.version(5).stores({
      sandbox: "id, updatedAt",
      attempts: "id, problemId, startedAt, updatedAt, status",
      syncState: "id",
      tombstones: "id",
      meta: "key",
      progress: "problemId",
      mySolutions: "id, problemId, createdAt",
    });
    this.version(6).stores({ drafts: "id, userId, problemId, [userId+problemId]" });
    this.version(7).stores({ lessons: "slug, updatedAt" });
    this.version(8).stores({ quizReviews: "id, slug, dueAt" });
  }
}

let instance: ArenaDB | null = null;

/** Lazily created so server-side imports never touch IndexedDB. */
export function db(): ArenaDB {
  instance ??= new ArenaDB();
  return instance;
}
