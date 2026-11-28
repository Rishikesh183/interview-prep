CREATE POLICY "own rows (select)" ON "progress" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("progress"."user_id" = (select auth.uid()));
--> statement-breakpoint
-- Scores are no longer written by browsers: the server re-runs the tests and records the result
-- through record_submission (service role only). Clients keep read access to their own rows.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.progress FROM anon, authenticated;
--> statement-breakpoint
REVOKE ALL ON public.solution_unlocks FROM anon;
--> statement-breakpoint
REVOKE UPDATE, DELETE, TRUNCATE ON public.solution_unlocks FROM authenticated;
--> statement-breakpoint
GRANT SELECT, INSERT ON public.solution_unlocks TO authenticated;
--> statement-breakpoint
-- Keep-best, except that an unverified (browser-written) row is replaced by the first
-- server-scored result instead of being merged with it.
CREATE OR REPLACE FUNCTION public.progress_keep_best() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.verified AND NOT OLD.verified THEN
    RETURN NEW;
  END IF;
  NEW.verified := OLD.verified OR NEW.verified;
  NEW.best_points := GREATEST(COALESCE(OLD.best_points, 0), COALESCE(NEW.best_points, 0));
  NEW.best_ratio := GREATEST(COALESCE(OLD.best_ratio, 0), COALESCE(NEW.best_ratio, 0));
  NEW.solved_at := CASE
    WHEN OLD.solved_at IS NULL THEN NEW.solved_at
    WHEN NEW.solved_at IS NULL THEN OLD.solved_at
    ELSE LEAST(OLD.solved_at, NEW.solved_at)
  END;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
-- Records one server-scored submission. Solutions unlocked before the first submission of a
-- problem forfeit that submission's points (the server decides, not the browser).
CREATE OR REPLACE FUNCTION public.record_submission(
  p_user uuid,
  p_problem_id text,
  p_points integer,
  p_ratio real,
  p_solved boolean,
  p_forfeited boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  forfeited boolean;
  saved public.progress;
BEGIN
  IF p_user IS NULL OR p_problem_id IS NULL OR p_problem_id !~ '^[a-z0-9-]{1,100}$'
    OR p_points IS NULL OR p_points < 0 OR p_points > 1000
    OR p_ratio IS NULL OR p_ratio < 0 OR p_ratio > 1
    OR p_solved IS NULL OR p_forfeited IS NULL THEN
    RAISE EXCEPTION 'Invalid submission' USING ERRCODE = '22023';
  END IF;
  -- Serialize submissions per user and problem so "first submission" is decided once.
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text || ':' || p_problem_id, 0));
  forfeited := p_forfeited OR (
    EXISTS (
      SELECT 1 FROM public.solution_unlocks AS u
      WHERE u.user_id = p_user AND u.problem_id = p_problem_id
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.progress AS p
      WHERE p.user_id = p_user AND p.problem_id = p_problem_id AND p.verified
    )
  );
  INSERT INTO public.progress AS p (user_id, problem_id, best_points, best_ratio, solved_at, verified)
  VALUES (
    p_user,
    p_problem_id,
    CASE WHEN forfeited THEN 0 ELSE p_points END,
    p_ratio,
    CASE WHEN p_solved THEN now() END,
    true
  )
  ON CONFLICT (user_id, problem_id) DO UPDATE SET
    best_points = EXCLUDED.best_points,
    best_ratio = EXCLUDED.best_ratio,
    solved_at = EXCLUDED.solved_at,
    verified = true
  RETURNING * INTO saved;
  RETURN jsonb_build_object(
    'forfeited', forfeited,
    'best_points', saved.best_points,
    'best_ratio', saved.best_ratio,
    'solved_at', saved.solved_at
  );
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.record_submission(uuid, text, integer, real, boolean, boolean) FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.record_submission(uuid, text, integer, real, boolean, boolean) TO service_role;
--> statement-breakpoint
-- Only server-scored (verified) rows count. Aggregate existing best-progress rows; no attempt history, new score table or profile copy.
-- Only the server service role can execute this function. Browser clients retain own-row RLS.
CREATE OR REPLACE FUNCTION public.all_time_leaderboard(p_catalog jsonb, p_viewer uuid)
RETURNS jsonb
-- Definer access is limited to this fixed aggregate: service_role cannot read auth.users directly.
-- No dynamic SQL; empty search_path; execute is revoked from all browser roles below.
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  WITH catalog AS (
    SELECT problem_id, max_points
    FROM pg_catalog.jsonb_to_recordset(p_catalog) AS c(problem_id text, max_points integer)
    WHERE max_points > 0
  ), totals AS (
    SELECT p.user_id,
      SUM(LEAST(GREATEST(COALESCE(p.best_points, 0), 0), c.max_points))::integer AS total_points,
      COUNT(*) FILTER (WHERE p.solved_at IS NOT NULL)::integer AS solved_count,
      COUNT(*)::integer AS attempted_count
    FROM public.progress AS p
    JOIN catalog AS c ON c.problem_id = p.problem_id
    WHERE p.verified
    GROUP BY p.user_id
  ), named AS (
    SELECT t.*, LEFT(COALESCE(
      NULLIF(BTRIM(u.raw_user_meta_data->>'user_name'), ''),
      NULLIF(BTRIM(u.raw_user_meta_data->>'preferred_username'), ''),
      NULLIF(BTRIM(u.raw_user_meta_data->>'display_name'), ''),
      NULLIF(BTRIM(u.raw_user_meta_data->>'full_name'), ''),
      NULLIF(BTRIM(u.raw_user_meta_data->>'name'), '')
    ), 60) AS proposed_name
    FROM totals AS t
    JOIN auth.users AS u ON u.id = t.user_id
  ), ranked AS (
    SELECT user_id,
      CASE WHEN proposed_name IS NULL OR POSITION('@' IN proposed_name) > 0
        THEN 'Designer ' || LEFT(user_id::text, 8)
        ELSE proposed_name END AS display_name,
      total_points, solved_count, attempted_count,
      RANK() OVER (ORDER BY total_points DESC)::integer AS rank
    FROM named
  ), leaders AS (
    SELECT * FROM ranked
    ORDER BY rank, solved_count DESC, display_name, user_id
    LIMIT 100
  )
  SELECT pg_catalog.jsonb_build_object(
    'entries', COALESCE((SELECT pg_catalog.jsonb_agg(pg_catalog.to_jsonb(l)
      ORDER BY l.rank, l.solved_count DESC, l.display_name, l.user_id) FROM leaders AS l), '[]'::jsonb),
    'current_user', (SELECT pg_catalog.to_jsonb(r) FROM ranked AS r WHERE r.user_id = p_viewer),
    'total_participants', (SELECT COUNT(*) FROM ranked)
  );
$$;
--> statement-breakpoint
NOTIFY pgrst, 'reload schema';
