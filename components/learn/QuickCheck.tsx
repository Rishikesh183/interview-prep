"use client";

import { Check, RotateCcw, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { saveQuizScore, useLessonProgress } from "@/lib/lessons/progress";
import type { QuizQuestion } from "@/lib/schema";
import { cn } from "@/lib/utils";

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
        {quiz.map((q, qi) => {
          const choice = picked[qi];
          return (
            <li key={`${round}-${qi}`} className="paper-card-soft space-y-3 p-4">
              <p className="font-medium">
                <span className="text-muted-foreground mr-1 font-mono">{qi + 1}.</span>
                {q.q}
              </p>
              <div className="grid gap-2">
                {q.options.map((opt, oi) => {
                  const isAnswer = oi === q.answer;
                  const chosen = choice === oi;
                  return (
                    <button
                      key={oi}
                      type="button"
                      disabled={choice !== null}
                      onClick={() => pick(qi, oi)}
                      className={cn(
                        "flex items-center gap-2 rounded-lg border-[1.5px] px-3 py-2 text-left text-sm transition-all",
                        choice === null &&
                          "border-[var(--line-strong)] bg-[var(--card)] hover:-translate-y-0.5 hover:border-[var(--ink)] hover:shadow-[3px_3px_0_var(--ink)]",
                        choice !== null &&
                          isAnswer &&
                          "border-[var(--tone-good)] bg-[var(--kind-technique)]",
                        chosen && !isAnswer && "border-[var(--tone-bad)] bg-[var(--kind-problem)]",
                        choice !== null &&
                          !isAnswer &&
                          !chosen &&
                          "border-[var(--line)] opacity-60",
                      )}
                    >
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full border-[1.5px] border-current font-mono text-[10px]">
                        {choice !== null && isAnswer ? (
                          <Check className="size-3" />
                        ) : chosen ? (
                          <X className="size-3" />
                        ) : (
                          String.fromCharCode(65 + oi)
                        )}
                      </span>
                      {opt}
                    </button>
                  );
                })}
              </div>
              {choice !== null && (
                <p className="lesson-rise text-sm text-[var(--ink-soft)]">
                  <b
                    className={
                      choice === q.answer ? "text-[var(--tone-good)]" : "text-[var(--tone-bad)]"
                    }
                  >
                    {choice === q.answer ? "Correct. " : "Not quite. "}
                  </b>
                  {q.why}
                </p>
              )}
            </li>
          );
        })}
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
