CREATE TABLE "solution_unlocks" (
	"user_id" uuid NOT NULL,
	"problem_id" text NOT NULL,
	"unlocked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "solution_unlocks_user_id_problem_id_pk" PRIMARY KEY("user_id","problem_id")
);
--> statement-breakpoint
ALTER TABLE "solution_unlocks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "progress" ADD COLUMN "verified" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "solution_unlocks" ADD CONSTRAINT "solution_unlocks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
DROP POLICY "own rows (all)" ON "progress" CASCADE;--> statement-breakpoint
CREATE POLICY "own rows (select)" ON "solution_unlocks" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("solution_unlocks"."user_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "own rows (insert)" ON "solution_unlocks" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("solution_unlocks"."user_id" = (select auth.uid()));