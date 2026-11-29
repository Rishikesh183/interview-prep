"use client";

import { Check, X } from "lucide-react";
import type { ReactNode } from "react";
import type { QuizQuestion } from "@/lib/schema";
import { cn } from "@/lib/utils";

/** One multiple-choice question: pick once, then the answer and explanation are shown. */
export function QuestionCard({
  q,
  label,
  choice,
  onPick,
  footer,
}: {
  q: QuizQuestion;
  /** Shown before the question, e.g. "1." */
  label?: ReactNode;
  choice: number | null;
  onPick: (option: number) => void;
  footer?: ReactNode;
}) {
  return (
    <div className="lx-card-soft h-full space-y-3 p-4">
      <p className="font-medium">
        {label && <span className="text-muted-foreground mr-1">{label}</span>}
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
              onClick={() => onPick(oi)}
              className={cn(
                "flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-all",
                choice === null &&
                  "border-[var(--lx-line-strong)] bg-[var(--lx-surface)] hover:border-[var(--lx-accent)] hover:bg-[var(--lx-accent-soft)]",
                choice !== null &&
                  isAnswer &&
                  "border-[var(--tone-good)] bg-[var(--kind-technique)]",
                chosen && !isAnswer && "border-[var(--tone-bad)] bg-[var(--kind-problem)]",
                choice !== null && !isAnswer && !chosen && "border-[var(--lx-line)] opacity-60",
              )}
            >
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full border border-current text-[10px]">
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
        <p className="lesson-rise text-sm text-[var(--lx-ink-soft)]">
          <b className={choice === q.answer ? "text-[var(--tone-good)]" : "text-[var(--tone-bad)]"}>
            {choice === q.answer ? "Correct. " : "Not quite. "}
          </b>
          {q.why}
        </p>
      )}
      {footer}
    </div>
  );
}
