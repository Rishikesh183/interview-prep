import { beforeEach, describe, expect, it, vi } from "vitest";
import { getProblem, loadProblems } from "@/lib/problems/load";
import { publicProblem } from "@/lib/problems/public";
import { PublicProblemSchema, SolutionContentSchema } from "@/lib/schema";
import { solutionContentResponse, unlockResponse } from "./http";

const { getUser, rows, queries, upsert } = vi.hoisted(() => ({
  getUser: vi.fn(),
  /** Rows RLS lets this user see: "<table>:<problem>". */
  rows: new Set<string>(),
  queries: [] as { table: string; filters: [string, string][] }[],
  upsert: vi.fn(),
}));
function from(table: string) {
  const query = { table, filters: [] as [string, string][] };
  queries.push(query);
  const builder = {
    select: () => builder,
    eq: (column: string, value: string) => {
      query.filters.push([column, value]);
      return builder;
    },
    maybeSingle: async () => {
      const problem = query.filters.find(([c]) => c === "problem_id")?.[1];
      return {
        data: rows.has(`${table}:${problem}`) ? { problem_id: problem } : null,
        error: null,
      };
    },
    upsert: (...args: unknown[]) => upsert(table, ...args),
  };
  return builder;
}
vi.mock("@/lib/supabase/config", () => ({ isSupabaseConfigured: true }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseServer: async () => ({ auth: { getUser }, from }),
}));
const user = { id: "11111111-1111-4111-8111-111111111111" };
beforeEach(() => {
  vi.clearAllMocks();
  rows.clear();
  queries.length = 0;
  rows.add("progress:url-shortener");
  getUser.mockResolvedValue({ data: { user }, error: null });
  upsert.mockResolvedValue({ error: null });
});

describe("reference content delivery", () => {
  it("redacts reference content from every public problem and solutions page payload", () => {
    for (const original of loadProblems()) {
      const practice = publicProblem(original);
      expect(practice.references).toEqual([]);
      expect(practice.functionalReqs).toEqual([]);
      expect(practice.nonFunctionalReqs).toEqual([]);
      expect(practice.deepDives).toEqual([]);
      expect(practice.rubricFocus).toEqual([]);
      expect(practice.tests).toEqual(original.tests);
      expect(practice.prompt).toBe(original.prompt);
      expect(
        PublicProblemSchema.safeParse({ ...practice, references: original.references }).success,
      ).toBe(false);
    }
  });
  it("refuses unauthenticated and invalid sessions without returning any answers", async () => {
    for (const identity of [
      { data: { user: null }, error: null },
      { data: { user }, error: { message: "expired" } },
    ]) {
      getUser.mockResolvedValue(identity);
      const response = await solutionContentResponse("url-shortener");
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ error: "Sign in to view solutions." });
    }
  });
  it("only returns full reference data for the verified identity, with private no-store headers", async () => {
    const response = await solutionContentResponse("url-shortener");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("Vary")).toBe("Cookie");
    const content = SolutionContentSchema.parse(await response.json());
    expect(content.viewerId).toBe(user.id);
    expect(content.problem.references).toEqual(getProblem("url-shortener")!.references);
  });
  it("refuses a signed-in user who has neither submitted nor unlocked the problem", async () => {
    rows.clear();
    const response = await solutionContentResponse("url-shortener");
    expect(response.status).toBe(403);
    const text = await response.text();
    expect(text).toMatch(/Unlock anyway/);
    expect(text).not.toContain(getProblem("url-shortener")!.references[0].name);
    // Both checks are scoped to this user and problem.
    expect(queries.map((q) => [q.table, q.filters])).toEqual([
      [
        "progress",
        [
          ["user_id", user.id],
          ["problem_id", "url-shortener"],
        ],
      ],
      [
        "solution_unlocks",
        [
          ["user_id", user.id],
          ["problem_id", "url-shortener"],
        ],
      ],
    ]);
  });
  it("serves content after an unlock recorded on the server", async () => {
    rows.clear();
    rows.add("solution_unlocks:url-shortener");
    expect((await solutionContentResponse("url-shortener")).status).toBe(200);
  });
  it("records Unlock anyway for the verified user only", async () => {
    const response = await unlockResponse("rate-limiter");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ viewerId: user.id, problemId: "rate-limiter" });
    expect(upsert).toHaveBeenCalledWith(
      "solution_unlocks",
      { user_id: user.id, problem_id: "rate-limiter" },
      { onConflict: "user_id,problem_id", ignoreDuplicates: true },
    );
    expect((await unlockResponse("missing")).status).toBe(404);
    upsert.mockResolvedValue({ error: { message: "denied" } });
    expect((await unlockResponse("rate-limiter")).status).toBe(503);
    getUser.mockResolvedValue({ data: { user: null }, error: null });
    expect((await unlockResponse("rate-limiter")).status).toBe(401);
  });
  it("handles unknown questions and verification outages without exposing content", async () => {
    expect((await solutionContentResponse("missing")).status).toBe(404);
    getUser.mockRejectedValue(new Error("private backend detail"));
    const response = await solutionContentResponse("url-shortener");
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("private backend detail");
  });
});
