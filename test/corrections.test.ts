import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/review/route";
import { memoryReviewCache } from "@/lib/ai/reviewCache";
import { RUBRIC } from "@/lib/ai/rubric";
import { cachedReview } from "@/lib/ai/service";
import { statusByProblem } from "@/lib/attempts/status";
import { newAttempt } from "@/lib/db/attempts";
import { db } from "@/lib/db/dexie";
import { listMySolutions, renameMySolution, saveMySolution } from "@/lib/db/mySolutions";
import { getProblem } from "@/lib/problems/load";
import { SyncEngine } from "@/lib/sync/engine";
import { mySolutionToRow } from "@/lib/sync/mapping";
import { weakUrlShortener } from "@/test/fixtures";

const USER = "11111111-1111-4111-8111-111111111111";

beforeEach(() => db().mySolutions.clear());
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("review cache", () => {
  it("never serves one problem's review for another problem with the same design", async () => {
    const content = JSON.stringify({
      scores: RUBRIC.map((r) => ({ dimension: r.dimension, score: 2, comment: "x" })),
      followUpQuestions: ["Why?"],
    });
    const fetchImpl = vi.fn(async () => Response.json({ choices: [{ message: { content } }] }));
    const deps = {
      config: { apiKey: "k", models: ["m"], reasoningEffort: "low" as const },
      cache: memoryReviewCache(),
      budget: null,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    };
    for (const id of ["url-shortener", "chat-app"]) {
      const review = await cachedReview(getProblem(id)!, newAttempt(id), "standard", deps);
      expect(review.cached).toBeUndefined();
    }
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});

describe("deep review", () => {
  it("is a 400 with an error body when no deep model is configured", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "k");
    vi.stubEnv("DEEP_REVIEW_MODEL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    const body = { problemId: "url-shortener", tier: "deep", attempt: weakUrlShortener() };
    const res = await POST(
      new Request("http://localhost/api/review", { method: "POST", body: JSON.stringify(body) }),
    );
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/DEEP_REVIEW_MODEL/);
  });
});

describe("saved solution renames", () => {
  async function syncRemoteTitle(localEdit: boolean) {
    const saved = await saveMySolution(
      { ...weakUrlShortener(), id: crypto.randomUUID() },
      "Original",
    );
    await db().mySolutions.update(saved.id, {
      pushedAt: saved.updatedAt,
      ...(localEdit ? { title: "Local edit", updatedAt: saved.updatedAt + 1 } : {}),
    });
    await new SyncEngine(
      {
        listProgress: async () => [],
        listMySolutions: async () => [{ ...mySolutionToRow(saved, USER), title: "Remote edit" }],
        upsertMySolutions: async () => {},
        removeMySolutions: async () => {},
      },
      USER,
    ).syncMySolutions();
    return (await listMySolutions("url-shortener"))[0].title;
  }

  it("pulls a rename made on another device", async () => {
    expect(await syncRemoteTitle(false)).toBe("Remote edit");
  });

  it("keeps a local rename that hasn't been pushed yet", async () => {
    expect(await syncRemoteTitle(true)).toBe("Local edit");
  });

  it("marks a rename dirty even if the creating device's clock was ahead", async () => {
    const future = Date.now() + 3_600_000;
    const saved = await saveMySolution(
      { ...weakUrlShortener(), id: crypto.randomUUID() },
      "Original",
      future,
    );
    await db().mySolutions.update(saved.id, { pushedAt: future });
    await renameMySolution(saved.id, "Renamed");
    const row = (await db().mySolutions.get(saved.id))!;
    expect(row.updatedAt).toBeGreaterThan(future);
  });
});

describe("status on a fresh device", () => {
  it("uses synced progress when there is no local history", () => {
    const row = { bestPoints: 0, bestRatio: 1, updatedAt: 1 };
    const progress = new Map([
      ["solved", { ...row, problemId: "solved", solvedAt: 1 }],
      ["tried", { ...row, problemId: "tried" }],
    ]);
    expect(Object.fromEntries(statusByProblem([], progress))).toEqual({
      solved: "solved",
      tried: "attempted",
    });
  });
});
