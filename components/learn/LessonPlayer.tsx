"use client";

import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  Lightbulb,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { buildFrames, diagramBounds, parseChange } from "@/lib/lessons/frames";
import { completeLesson, saveLessonStep, useLessonProgress } from "@/lib/lessons/progress";
import type { Lesson, Metric, StepKind } from "@/lib/schema";
import { cn } from "@/lib/utils";
import { LessonDiagram } from "./LessonDiagram";
import { plainText, StepText } from "./StepText";

export const KIND_LABEL: Record<StepKind, string> = {
  setup: "Setup",
  problem: "Problem",
  insight: "Insight",
  technique: "Technique",
  tradeoff: "Trade-off",
  case: "Case",
  solution: "Solution",
  recap: "Recap",
};

const MARK = {
  add: { sign: "+", color: "var(--tone-good)" },
  change: { sign: "~", color: "var(--tone-normal)" },
  warn: { sign: "!", color: "var(--tone-bad)" },
  result: { sign: "=", color: "var(--rust)" },
  note: { sign: "#", color: "var(--muted-foreground)" },
} as const;

const METRIC_TONE: Record<Metric["tone"], string> = {
  normal: "border-[var(--line-strong)]",
  good: "border-[var(--tone-good)] text-[var(--tone-good)]",
  warn: "border-[var(--tone-warn)] text-[var(--tone-warn)]",
  bad: "border-[var(--tone-bad)] text-[var(--tone-bad)]",
};

type Next = { slug: string; title: string; interactive: boolean } | undefined;

export function LessonPlayer({ lesson, next }: { lesson: Lesson; next: Next }) {
  const { frames } = useMemo(() => buildFrames(lesson.diagram, lesson.steps), [lesson]);
  const bounds = useMemo(() => diagramBounds(lesson.diagram.nodes), [lesson]);
  const total = lesson.steps.length;
  const progress = useLessonProgress(lesson.slug);
  const [index, setIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const [paused, setPaused] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [resumeDismissed, setResumeDismissed] = useState(false);
  /** Steps whose "your turn" question has been answered and revealed. */
  const [revealed, setRevealed] = useState<number[]>([]);
  const stage = useRef<HTMLDivElement>(null);

  const step = lesson.steps[index];
  // Until a "your turn" step is revealed, keep showing the previous diagram and numbers.
  const hidden = !!step.yourTurn && !revealed.includes(index) && !finished;
  const frame = hidden ? frames[Math.max(0, index - 1)] : frames[index];
  const metrics = hidden ? (lesson.steps[index - 1]?.metrics ?? []) : step.metrics;
  const reveal = useCallback(() => setRevealed((r) => [...r, index]), [index]);
  const resumeAt =
    progress && !progress.completedAt && progress.step > 0 && !resumeDismissed && index === 0
      ? progress.step
      : null;

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window)
      window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  const go = useCallback(
    (to: number) => {
      const target = Math.max(0, Math.min(total - 1, to));
      stopSpeaking();
      setFinished(false);
      setIndex(target);
      setResumeDismissed(true);
      void saveLessonStep(lesson.slug, target);
    },
    [lesson.slug, total, stopSpeaking],
  );

  const finish = useCallback(() => {
    stopSpeaking();
    setFinished(true);
    void completeLesson(lesson.slug, total - 1);
  }, [lesson.slug, total, stopSpeaking]);

  const forward = useCallback(() => {
    if (hidden) reveal();
    else if (index < total - 1) go(index + 1);
    else finish();
  }, [hidden, reveal, index, total, go, finish]);

  const fullscreen = () => {
    const el = stage.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.();
  };

  const speak = () => {
    if (!("speechSynthesis" in window)) return;
    if (speaking) return stopSpeaking();
    const text = hidden && step.yourTurn ? step.yourTurn : step.body;
    const u = new SpeechSynthesisUtterance(`${step.title}. ${plainText(text)}`);
    u.onend = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
    setSpeaking(true);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable=true]")) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        forward();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(finished ? index : index - 1);
      } else if (e.key === " " && !t.closest("button, a")) {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === "r" || e.key === "R") {
        setReplayKey((k) => k + 1);
        setPaused(false);
      } else if (e.key === "f" || e.key === "F") fullscreen();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [forward, go, index, finished]);

  useEffect(() => stopSpeaking, [stopSpeaking]);

  // Deep link: /learn/<slug>?step=4 opens step 4 (1-based).
  useEffect(() => {
    const n = Number(new URLSearchParams(window.location.search).get("step"));
    if (Number.isInteger(n) && n >= 1 && n <= total) {
      setIndex(n - 1);
      setResumeDismissed(true);
    }
  }, [total]);

  return (
    <section aria-label="Interactive lesson" className="space-y-4">
      {/* Step pips */}
      <ol className="flex flex-wrap items-center gap-1.5" aria-label="Lesson steps">
        {lesson.steps.map((s, i) => {
          const seen = i <= Math.max(index, progress?.maxStep ?? 0) || !!progress?.completedAt;
          const current = i === index && !finished;
          return (
            <li key={i}>
              <button
                type="button"
                onClick={() => go(i)}
                title={`Step ${i + 1}: ${s.title}`}
                aria-label={`Step ${i + 1}: ${s.title}`}
                aria-current={current ? "step" : undefined}
                className={cn(
                  "block h-3 rounded-full border-[1.5px] border-[var(--ink)] transition-all",
                  current ? "w-10" : "w-5 hover:w-7",
                  !seen && "opacity-40",
                )}
                style={{ background: seen ? `var(--kind-${s.kind})` : "transparent" }}
              />
            </li>
          );
        })}
        <li className="text-muted-foreground ml-2 font-mono text-xs">
          {finished ? "done" : `${index + 1} / ${total}`}
        </li>
      </ol>

      {resumeAt !== null && (
        <div className="paper-card-soft lesson-rise flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
          <span>
            Welcome back. Continue at step {resumeAt + 1}: <b>{lesson.steps[resumeAt]?.title}</b>
          </span>
          <span className="flex gap-2">
            <Button size="sm" onClick={() => go(resumeAt)}>
              Continue <ArrowRight />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setResumeDismissed(true)}>
              Start over
            </Button>
          </span>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        {/* Stage */}
        <div
          ref={stage}
          className="paper-card flex min-h-0 flex-col overflow-hidden bg-[var(--card)]"
        >
          <div className="flex flex-wrap items-center gap-2 border-b-[1.5px] border-[var(--ink)] px-3 py-2">
            <div className="flex min-h-7 flex-1 flex-wrap gap-1.5">
              {metrics.map((m) => (
                <span
                  key={m.label}
                  className={cn(
                    "lesson-rise rounded-full border-[1.5px] bg-[var(--sheet)] px-2.5 py-0.5 font-mono text-[11px]",
                    METRIC_TONE[m.tone],
                  )}
                >
                  <span className="text-muted-foreground">{m.label}</span> <b>{m.value}</b>
                </span>
              ))}
            </div>
            <Button
              size="icon-sm"
              variant="ghost"
              onClick={() => setPaused((p) => !p)}
              title={paused ? "Play traffic (Space)" : "Pause traffic (Space)"}
              aria-label={paused ? "Play traffic" : "Pause traffic"}
            >
              {paused ? <Play /> : <Pause />}
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              onClick={() => {
                setReplayKey((k) => k + 1);
                setPaused(false);
              }}
              title="Replay this step (R)"
              aria-label="Replay this step"
            >
              <RotateCcw />
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              onClick={fullscreen}
              title="Full screen (F)"
              aria-label="Show the diagram full screen"
            >
              <Maximize2 />
            </Button>
          </div>
          <div className="paper-grid flex flex-1 items-center bg-[var(--sheet)]">
            <div
              className="relative max-h-[560px] min-h-[260px] w-full p-2 [:fullscreen_&]:max-h-none"
              style={{ aspectRatio: `${bounds.w} / ${bounds.h}` }}
            >
              <LessonDiagram
                diagram={lesson.diagram}
                frame={frame}
                paused={paused}
                replayKey={replayKey}
                title={step.title}
              />
            </div>
          </div>
          <p className="text-muted-foreground border-t border-[var(--line)] px-3 py-1.5 text-[11px]">
            Dots are requests · dashed lines are async · <kbd className="font-mono">←</kbd>{" "}
            <kbd className="font-mono">→</kbd> steps · <kbd className="font-mono">Space</kbd> pause
            · <kbd className="font-mono">R</kbd> replay
          </p>
        </div>

        {/* Narration */}
        {finished ? (
          <Completion lesson={lesson} next={next} onReplay={() => go(0)} />
        ) : (
          <article key={index} className="paper-card lesson-rise flex flex-col gap-4 p-5">
            <div className="flex items-center justify-between gap-2">
              <span
                className="rounded-full border-[1.5px] border-[var(--ink)] px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-wide uppercase"
                style={{ background: `var(--kind-${step.kind})` }}
              >
                {KIND_LABEL[step.kind]}
              </span>
              <span className="flex items-center gap-1">
                <span className="text-muted-foreground font-mono text-xs">
                  Step {index + 1} of {total}
                </span>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  onClick={speak}
                  title={speaking ? "Stop reading" : "Read aloud"}
                  aria-label={speaking ? "Stop reading" : "Read aloud"}
                >
                  {speaking ? <VolumeX /> : <Volume2 />}
                </Button>
              </span>
            </div>
            {step.stage && (
              <p className="-mb-2 font-mono text-[11px] font-semibold tracking-wider text-[var(--rust)] uppercase">
                {step.stage}
              </p>
            )}
            <h2 className="font-mono text-xl leading-tight font-semibold tracking-tight">
              {step.title}
            </h2>
            {hidden && step.yourTurn ? (
              <YourTurn prompt={step.yourTurn} onReveal={reveal} />
            ) : (
              <>
                <StepText className="text-[15px] text-[var(--ink-soft)]">{step.body}</StepText>

                {step.tip && (
                  <div className="flex gap-2 rounded-xl border-[1.5px] border-dashed border-[var(--rust)] bg-[var(--sheet)] p-3 text-sm">
                    <Lightbulb className="mt-0.5 size-4 shrink-0 text-[var(--rust)]" />
                    <span>{step.tip}</span>
                  </div>
                )}

                {step.changes.length > 0 && (
                  <div>
                    <h3 className="text-muted-foreground mb-1.5 font-mono text-[11px] font-semibold tracking-wider uppercase">
                      What changed
                    </h3>
                    <ul className="space-y-1 font-mono text-[12.5px]">
                      {step.changes.map((line, i) => {
                        const { mark, text } = parseChange(line);
                        return (
                          <li
                            key={i}
                            className="lesson-rise flex gap-2"
                            style={{ animationDelay: `${120 + i * 90}ms` }}
                          >
                            <span
                              className="w-3 shrink-0 font-bold"
                              style={{ color: MARK[mark].color }}
                            >
                              {MARK[mark].sign}
                            </span>
                            <span>{text}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </>
            )}

            <div className="mt-auto flex items-center justify-between gap-2 pt-2">
              <Button variant="outline" onClick={() => go(index - 1)} disabled={index === 0}>
                <ArrowLeft /> Back
              </Button>
              <Button onClick={forward} className="border-[1.5px] border-[var(--ink)]">
                {hidden ? (
                  <>
                    Reveal answer <Eye />
                  </>
                ) : index === total - 1 ? (
                  <>
                    Finish lesson <Check />
                  </>
                ) : (
                  <>
                    Next: {clipTitle(lesson.steps[index + 1].title)} <ArrowRight />
                  </>
                )}
              </Button>
            </div>
          </article>
        )}
      </div>
    </section>
  );
}

/** Think first: the learner answers before the step's explanation is shown. */
function YourTurn({ prompt, onReveal }: { prompt: string; onReveal: () => void }) {
  return (
    <div className="lesson-rise space-y-3 rounded-xl border-[1.5px] border-[var(--ink)] bg-[var(--kind-insight)] p-4">
      <p className="font-mono text-[11px] font-semibold tracking-wider uppercase">Your turn</p>
      <StepText className="text-[15px]">{prompt}</StepText>
      <textarea
        aria-label="Your answer (not saved)"
        placeholder="Jot your answer, or say it out loud. Nothing is saved."
        rows={4}
        className="w-full rounded-lg border-[1.5px] border-[var(--line-strong)] bg-[var(--card)] p-2 text-sm outline-none focus:border-[var(--ink)]"
      />
      <Button size="sm" variant="outline" onClick={onReveal}>
        <Eye /> Reveal the answer
      </Button>
    </div>
  );
}

const clipTitle = (t: string) => (t.length > 22 ? `${t.slice(0, 21)}…` : t);

function Completion({
  lesson,
  next,
  onReplay,
}: {
  lesson: Lesson;
  next: Next;
  onReplay: () => void;
}) {
  return (
    <article className="paper-card lesson-rise flex flex-col gap-4 p-5">
      <div className="flex items-center gap-3">
        <span className="lesson-stamp inline-block rounded-lg border-[2.5px] border-[var(--tone-good)] px-3 py-1 font-mono text-sm font-bold tracking-widest text-[var(--tone-good)] uppercase">
          Lesson complete
        </span>
      </div>
      <h2 className="font-mono text-lg font-semibold">Key takeaways</h2>
      <ul className="space-y-2 text-sm">
        {lesson.takeaways.map((t, i) => (
          <li key={i} className="lesson-rise flex gap-2" style={{ animationDelay: `${i * 90}ms` }}>
            <Check className="mt-0.5 size-4 shrink-0 text-[var(--tone-good)]" />
            <StepText>{t}</StepText>
          </li>
        ))}
      </ul>
      <div className="mt-auto flex flex-wrap gap-2 pt-2">
        <Button asChild variant="outline">
          <a href="#quick-check">Take the quick check</a>
        </Button>
        {next && (
          <Button asChild className="border-[1.5px] border-[var(--ink)]">
            <Link href={`/learn/${next.slug}`}>
              Next: {clipTitle(next.title)} <ArrowRight />
            </Link>
          </Button>
        )}
        <Button variant="ghost" onClick={onReplay}>
          <RotateCcw /> Replay
        </Button>
      </div>
    </article>
  );
}
