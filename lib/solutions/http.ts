import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getProblem } from "@/lib/problems/load";
import { supabaseServer } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
  });

export const LOCKED_MESSAGE =
  "Submit this problem first, or use “Unlock anyway” (that attempt then scores 0).";

/** The caller's own submission or unlock for this problem (RLS limits both tables to them). */
async function hasAccess(client: SupabaseClient, userId: string, problemId: string) {
  const [submitted, unlocked] = await Promise.all(
    ["progress", "solution_unlocks"].map((table) =>
      client
        .from(table)
        .select("problem_id")
        .eq("user_id", userId)
        .eq("problem_id", problemId)
        .maybeSingle(),
    ),
  );
  if (submitted.error || unlocked.error) throw new Error("Access check failed");
  return Boolean(submitted.data || unlocked.data);
}

/**
 * Reference content is delivered only to a verified user who has submitted the problem or
 * recorded an "Unlock anyway" for it. Local browser flags are never enough on their own.
 */
export async function solutionContentResponse(problemId: string): Promise<Response> {
  if (!isSupabaseConfigured)
    return json({ error: "Sign-in must be configured to view solutions." }, 503);
  try {
    const client = await supabaseServer();
    const identity = client ? await client.auth.getUser() : null;
    if (!client || !identity || identity.error || !identity.data.user)
      return json({ error: "Sign in to view solutions." }, 401);
    const problem = getProblem(problemId);
    if (!problem) return json({ error: "Unknown problem." }, 404);
    if (!(await hasAccess(client, identity.data.user.id, problem.id)))
      return json({ error: LOCKED_MESSAGE }, 403);
    return json({ viewerId: identity.data.user.id, problem });
  } catch {
    return json({ error: "Couldn't load solutions. Check your connection and try again." }, 503);
  }
}

/** "Unlock anyway": recorded on the server, so the next submission of this problem scores 0. */
export async function unlockResponse(problemId: string): Promise<Response> {
  if (!isSupabaseConfigured)
    return json({ error: "Sign-in must be configured to view solutions." }, 503);
  try {
    const client = await supabaseServer();
    const identity = client ? await client.auth.getUser() : null;
    if (!client || !identity || identity.error || !identity.data.user)
      return json({ error: "Sign in to view solutions." }, 401);
    if (!getProblem(problemId)) return json({ error: "Unknown problem." }, 404);
    const { error } = await client
      .from("solution_unlocks")
      .upsert(
        { user_id: identity.data.user.id, problem_id: problemId },
        { onConflict: "user_id,problem_id", ignoreDuplicates: true },
      );
    if (error) throw new Error("Unlock failed");
    return json({ viewerId: identity.data.user.id, problemId });
  } catch {
    return json({ error: "Couldn't unlock solutions. Check your connection and try again." }, 503);
  }
}
