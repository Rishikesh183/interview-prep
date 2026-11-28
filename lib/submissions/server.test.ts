import { beforeEach, describe, expect, it, vi } from "vitest";
import { getProblem } from "@/lib/problems/load";
import { AttemptSchema, SubmissionResultSchema } from "@/lib/schema";
import { submissionResponse } from "./server";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), rpc: vi.fn(), admin: vi.fn() }));
vi.mock("@/lib/supabase/config", () => ({ isSupabaseConfigured: true }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseServer: async () => ({ auth: { getUser: mocks.getUser } }),
}));
vi.mock("@/lib/supabase/admin", () => ({ supabaseAdmin: mocks.admin }));

const user = { id: "11111111-1111-4111-8111-111111111111" };
const problem = getProblem("url-shortener")!;
const reference = problem.references.find((r) => r.graph)!;
const attempt = (over: Record<string, unknown> = {}) =>
  AttemptSchema.parse({
    id: "a1",
    problemId: problem.id,
    startedAt: 0,
    updatedAt: 0,
    graph: reference.graph,
    apis: reference.apis,
    entities: reference.entities,
    ...over,
  });
const post = (body: unknown) =>
  submissionResponse(
    new Request("http://localhost/api/submissions", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
const recorded = (over = {}) => ({
  data: { forfeited: false, best_points: 10, best_ratio: 1, solved_at: null, ...over },
  error: null,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getUser.mockResolvedValue({ data: { user }, error: null });
  mocks.admin.mockReturnValue({ rpc: mocks.rpc });
  mocks.rpc.mockResolvedValue(recorded());
});

describe("POST /api/submissions", () => {
  it("scores the design on the server and records it for the verified user", async () => {
    const response = await post({ problemId: problem.id, attempt: attempt() });
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const result = SubmissionResultSchema.parse(await response.json());
    expect(result).toMatchObject({ viewerId: user.id, points: 10, solved: true, forfeited: false });
    expect(mocks.rpc).toHaveBeenCalledWith("record_submission", {
      p_user: user.id,
      p_problem_id: problem.id,
      p_points: 10,
      p_ratio: 1,
      p_solved: true,
      p_forfeited: false,
    });
  });

  it("ignores points and test results the browser claims", async () => {
    const forged = attempt({
      graph: { nodes: [], edges: [] },
      apis: [],
      points: 40,
      testRun: {
        ranAt: 0,
        results: problem.tests.map((t) => ({ id: t.id, passed: true, core: true })),
      },
    });
    const result = SubmissionResultSchema.parse(
      await (await post({ problemId: problem.id, attempt: forged })).json(),
    );
    expect(result.solved).toBe(false);
    expect(mocks.rpc.mock.calls[0][1]).toMatchObject({ p_points: result.points, p_solved: false });
    expect(result.points).toBeLessThan(10);
  });

  it("applies hints and caps them at the problem's own hint count", async () => {
    const result = SubmissionResultSchema.parse(
      await (await post({ problemId: problem.id, attempt: attempt({ hintsRevealed: 2 }) })).json(),
    );
    expect(result.points).toBe(5); // round(10 × 1 × 0.5)
    const many = SubmissionResultSchema.parse(
      await (await post({ problemId: problem.id, attempt: attempt({ hintsRevealed: 99 }) })).json(),
    );
    // url-shortener has 3 hints, so 99 claimed hints cost the same as revealing all 3.
    expect(many.hintMultiplier).toBe(1 - 0.25 * problem.hints.length);
  });

  it("returns 0 points when the database says the solutions were unlocked first", async () => {
    mocks.rpc.mockResolvedValue(recorded({ forfeited: true, best_points: 0 }));
    const result = SubmissionResultSchema.parse(
      await (await post({ problemId: problem.id, attempt: attempt() })).json(),
    );
    expect(result).toMatchObject({ points: 0, forfeited: true, solved: true });
  });

  it("refuses unauthenticated, malformed, mismatched, unknown and oversized submissions", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
    expect((await post({ problemId: problem.id, attempt: attempt() })).status).toBe(401);
    mocks.getUser.mockResolvedValue({ data: { user }, error: null });
    expect((await post("not json")).status).toBe(400);
    expect((await post({ problemId: problem.id })).status).toBe(400);
    expect((await post({ problemId: "chat-app", attempt: attempt() })).status).toBe(400);
    expect(
      (await post({ problemId: "nope", attempt: attempt({ problemId: "nope" }) })).status,
    ).toBe(404);
    expect((await post("x".repeat(1_048_577))).status).toBe(413);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("fails closed without leaking backend details", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "42501", message: "secret detail" } });
    const failed = await post({ problemId: problem.id, attempt: attempt() });
    expect(failed.status).toBe(503);
    expect(await failed.text()).not.toContain("secret detail");
    mocks.admin.mockReturnValue(null);
    expect((await post({ problemId: problem.id, attempt: attempt() })).status).toBe(503);
    log.mockRestore();
  });
});
