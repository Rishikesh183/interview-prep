"use client";

import { RotateCcw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { recordQuizAnswer, saveQuizScore, useLessonProgress } from "@/lib/lessons/progress";
import type { QuizQuestion } from "@/lib/schema";
import { QuestionCard } from "./QuestionCard";

export function QuickCheck({ slug, quiz }: { slug: string; quiz: QuizQuestion[] }) {
  const [picked, setPicked] = useState<(number | null)[]>(() => quiz.map(() => null));
  const [round, setRound] = useState(0);
  const progress = useLessonProgress(slug);
  const answered = picked.filter((p) => p !== null).length;
  const correct = picked.filter((p, i) => p === quiz[i].answer).length;
  const done = answered === quiz.length;

  const pick = (qi: number, oi: number) => {
    if (picked[qi] !== null) return;
    const nextPicked = picked.map((p, i) => (i === qi ? oi : p));
    setPicked(nextPicked);
    void recordQuizAnswer(slug, qi, oi === quiz[qi].answer);
    if (nextPicked.every((p) => p !== null)) {
      const score = nextPicked.filter((p, i) => p === quiz[i].answer).length;
      void saveQuizScore(slug, score, quiz.length);
    }
  };

  return (
    <section id="quick-check" aria-labelledby="quick-check-title" className="scroll-mt-6 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="quick-check-title" className="font-mono text-xl font-semibold">
            Quick check
          </h2>
          <p className="text-muted-foreground text-sm">
            {quiz.length} questions. Pick an answer to see why.
          </p>
        </div>
        {progress?.quizBest !== undefined && (
          <span className="text-muted-foreground font-mono text-xs">
            best: {progress.quizBest}/{progress.quizTotal ?? quiz.length}
          </span>
        )}
      </div>
      <ol className="grid gap-4 md:grid-cols-2">
        {quiz.map((q, qi) => (
          <li key={`${round}-${qi}`}>
            <QuestionCard
              q={q}
              label={`${qi + 1}.`}
              choice={picked[qi]}
              onPick={(oi) => pick(qi, oi)}
            />
          </li>
        ))}
      </ol>
      {done && (
        <div className="paper-card lesson-rise flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="font-mono">
            <b className="text-lg">
              {correct}/{quiz.length}
            </b>{" "}
            {correct === quiz.length
              ? "Perfect. You could teach this."
              : correct >= quiz.length / 2
                ? "Solid. Review the misses above."
                : "Worth another pass through the lesson."}
            {correct < quiz.length && (
              <>
                {" "}
                <Link href="/learn/review" className="text-[var(--rust)] underline">
                  Misses are saved for review.
                </Link>
              </>
            )}
          </p>
          <Button
            variant="outline"
            onClick={() => {
              setPicked(quiz.map(() => null));
              setRound((r) => r + 1);
            }}
          >
            <RotateCcw /> Try again
          </Button>
        </div>
      )}
    </section>
  );
}
