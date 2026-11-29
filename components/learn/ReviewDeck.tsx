"use client";

import { ArrowLeft, CalendarClock, PartyPopper } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { recordQuizAnswer, useQuizReviews } from "@/lib/lessons/progress";
import { isDue, REVIEW_INTERVALS_DAYS } from "@/lib/lessons/review";
import type { QuizQuestion } from "@/lib/schema";
import { QuestionCard } from "./QuestionCard";

export type ReviewSource = { slug: string; title: string; quiz: QuizQuestion[] };

/** Quick-check questions the learner missed, due for another try. */
export function ReviewDeck({ sources }: { sources: ReviewSource[] }) {
  const reviews = useQuizReviews();
  const bySlug = new Map(sources.map((s) => [s.slug, s]));
  // Freeze the due list when the page opens, so cards don't vanish as they are answered.
  const [session, setSession] = useState<string[] | null>(null);
  const [picked, setPicked] = useState<Record<string, number>>({});
  if (session === null && reviews) {
    const now = Date.now();
    setSession(
      reviews
        .filter((r) => isDue(r, now) && bySlug.get(r.slug)?.quiz[r.index])
        .sort((a, b) => a.dueAt - b.dueAt)
        .map((r) => r.id),
    );
  }

  const upcoming = (reviews ?? []).filter((r) => !session?.includes(r.id) && !isDue(r, Date.now()));
  const answered = Object.keys(picked).length;
  const right = Object.entries(picked).filter(([id, choice]) => {
    const [slug, index] = splitId(id);
    return bySlug.get(slug)?.quiz[index]?.answer === choice;
  }).length;

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <Link
          href="/learn"
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 font-mono text-xs"
        >
          <ArrowLeft className="size-3" /> Course
        </Link>
        <h1 className="font-mono text-3xl font-semibold tracking-tight">Review your misses</h1>
        <p className="max-w-2xl text-[15px] text-[var(--ink-soft)]">
          Every quick-check question you get wrong lands here. Get it right and it comes back after{" "}
          {REVIEW_INTERVALS_DAYS.join(", then ")} days; one more correct answer retires it. Get it
          wrong and it starts over.
        </p>
        {session && (
          <p className="text-muted-foreground font-mono text-xs">
            {session.length} due now · {upcoming.length} scheduled later
            {answered > 0 && ` · ${right}/${answered} right this session`}
          </p>
        )}
      </header>

      {session === null ? (
        <p className="text-muted-foreground text-sm">Loading…</p>
      ) : session.length === 0 ? (
        <div className="paper-card flex flex-col items-start gap-3 p-6">
          <PartyPopper className="size-6 text-[var(--rust)]" />
          <p className="font-mono text-lg font-semibold">Nothing due right now.</p>
          <p className="text-sm text-[var(--ink-soft)]">
            {upcoming.length
              ? `${upcoming.length} question${upcoming.length === 1 ? "" : "s"} will come back on schedule.`
              : "Take a lesson's quick check; any misses will show up here."}
          </p>
          <Link href="/learn" className="text-sm text-[var(--rust)] underline">
            Back to the course
          </Link>
        </div>
      ) : (
        <ol className="grid gap-4 md:grid-cols-2">
          {session.map((id) => {
            const [slug, index] = splitId(id);
            const source = bySlug.get(slug);
            const q = source?.quiz[index];
            if (!source || !q) return null;
            return (
              <li key={id}>
                <QuestionCard
                  q={q}
                  choice={picked[id] ?? null}
                  onPick={(oi) => {
                    setPicked((p) => ({ ...p, [id]: oi }));
                    void recordQuizAnswer(slug, index, oi === q.answer);
                  }}
                  footer={
                    <p className="text-muted-foreground flex items-center gap-1 border-t border-[var(--line)] pt-2 font-mono text-[11px]">
                      <CalendarClock className="size-3" /> from{" "}
                      <Link
                        href={`/learn/${slug}#quick-check`}
                        className="text-[var(--rust)] underline"
                      >
                        {source.title}
                      </Link>
                    </p>
                  }
                />
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

function splitId(id: string): [string, number] {
  const at = id.lastIndexOf("#");
  return [id.slice(0, at), Number(id.slice(at + 1))];
}
