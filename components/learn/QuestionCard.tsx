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
    <div className="paper-card-soft h-full space-y-3 p-4">
      <p className="font-medium">
        {label && <span className="text-muted-foreground mr-1 font-mono">{label}</span>}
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
                "flex items-center gap-2 rounded-lg border-[1.5px] px-3 py-2 text-left text-sm transition-all",
                choice === null &&
                  "border-[var(--line-strong)] bg-[var(--card)] hover:-translate-y-0.5 hover:border-[var(--ink)] hover:shadow-[3px_3px_0_var(--ink)]",
                choice !== null &&
                  isAnswer &&
                  "border-[var(--tone-good)] bg-[var(--kind-technique)]",
                chosen && !isAnswer && "border-[var(--tone-bad)] bg-[var(--kind-problem)]",
                choice !== null && !isAnswer && !chosen && "border-[var(--line)] opacity-60",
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
