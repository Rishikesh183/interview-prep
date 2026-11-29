"use client";

import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Layers,
  RotateCcw,
  Search,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAllLessonProgress, useQuizReviews } from "@/lib/lessons/progress";
import { isDue } from "@/lib/lessons/review";
import type { ConceptSummary, LessonProgress, LessonSummary } from "@/lib/schema";
import { cn } from "@/lib/utils";

export type CourseItem = ConceptSummary & { lesson?: LessonSummary };
export type CourseMapModule = { id: string; title: string; blurb: string; items: CourseItem[] };

type Filter = "all" | "interactive" | "pattern" | "foundation";
const FILTERS: [Filter, string][] = [
  ["all", "Everything"],
  ["interactive", "Interactive lessons"],
  ["pattern", "Interview patterns"],
  ["foundation", "Foundations"],
];

const normalize = (value: string) => value.toLowerCase().replace(/[\s_-]+/g, "");

export function CourseMap({ modules }: { modules: CourseMapModule[] }) {
  const progress = useAllLessonProgress() ?? {};
  const reviews = useQuizReviews() ?? [];
  const due = reviews.filter((r) => isDue(r, Date.now())).length;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const all = modules.flatMap((m) => m.items);
  const lessons = all.filter((i) => i.lesson);
  const steps = lessons.reduce((n, i) => n + (i.lesson?.steps ?? 0), 0);
  const completed = lessons.filter((i) => progress[i.slug]?.completedAt).length;

  const resume = (() => {
    const inProgress = lessons
      .map((i) => ({ item: i, p: progress[i.slug] }))
      .filter((x): x is { item: CourseItem; p: LessonProgress } => !!x.p && !x.p.completedAt)
      .sort((a, b) => b.p.updatedAt - a.p.updatedAt)[0];
    if (inProgress) return { item: inProgress.item, p: inProgress.p, label: "Continue" };
    const fresh = lessons.find((i) => !progress[i.slug]);
    return fresh
      ? { item: fresh, p: undefined, label: completed ? "Up next" : "Start here" }
      : null;
  })();

  const match = (i: CourseItem) =>
    (filter === "all" || (filter === "interactive" ? !!i.lesson : i.kind === filter)) &&
    normalize(`${i.title} ${i.summary} ${i.tags.join(" ")} ${i.lesson?.hook ?? ""}`).includes(
      normalize(query),
    );
  const shown = modules
    .map((m, n) => ({ ...m, n, items: m.items.filter(match) }))
    .filter((m) => m.items.length);

  return (
    <div className="space-y-12">
      {/* Hero */}
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-center">
        <div className="space-y-4">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-[var(--lx-accent-soft)] px-3 py-1 text-xs font-medium text-[var(--lx-accent)]">
            <Sparkles className="size-3.5" aria-hidden="true" /> Interactive system design course
          </p>
          <h1 className="text-3xl leading-tight font-bold tracking-tight sm:text-4xl">
            See how systems behave, then explain them in the interview.
          </h1>
          <p className="max-w-xl text-[15px] leading-relaxed text-[var(--lx-ink-soft)]">
            Every lesson is a live diagram you step through: requests flow, parts fail, and each fix
            appears on the board. Finish with a quick check and an interview corner covering what to
            ask, what to say and the follow-ups to expect.
          </p>
          <dl className="flex flex-wrap gap-2 text-xs">
            {(
              [
                [modules.length, "modules"],
                [lessons.length, "lessons"],
                [steps, "steps"],
              ] as const
            ).map(([n, label]) => (
              <div
                key={label}
                className="flex items-baseline gap-1 rounded-lg border border-[var(--lx-line)] bg-[var(--lx-surface)] px-2.5 py-1"
              >
                <dt className="sr-only">{label}</dt>
                <dd className="font-semibold tabular-nums">{n}</dd>
                <span aria-hidden="true" className="text-muted-foreground">
                  {label}
                </span>
              </div>
            ))}
          </dl>
        </div>
        {resume && (
          <Link
            href={`/learn/${resume.item.slug}`}
            className="group block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--lx-accent)]"
          >
            <article className="lx-card lx-hover relative overflow-hidden p-5">
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-0 w-1.5 bg-[var(--lx-accent)]"
              />
              <p className="text-xs font-semibold tracking-wide text-[var(--lx-accent)] uppercase">
                {resume.label}
              </p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight">{resume.item.title}</h2>
              <p className="text-muted-foreground mt-1 line-clamp-2 text-sm">
                {resume.item.lesson?.hook}
              </p>
              {resume.p && resume.item.lesson && (
                <Bar value={(resume.p.maxStep + 1) / resume.item.lesson.steps} className="mt-4" />
              )}
              <p className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-[var(--lx-accent)]">
                {resume.p ? `Step ${resume.p.step + 1} of ${resume.item.lesson?.steps}` : "Begin"}
                <ArrowRight
                  className="size-4 transition-transform group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </p>
            </article>
          </Link>
        )}
      </div>

      {/* Search + filters */}
      <div className="lx-card-soft flex flex-wrap items-center gap-3 p-2">
        <div className="relative w-full max-w-sm">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            type="search"
            aria-label="Search the course"
            placeholder="Search caching, sharding, fan-out…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="bg-[var(--lx-surface)] pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Filter lessons">
          {FILTERS.map(([value, label]) => (
            <Button
              key={value}
              size="sm"
              variant={filter === value ? "default" : "ghost"}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {label}
            </Button>
          ))}
        </div>
        <span className="ml-auto flex items-center gap-3 pr-2 text-xs" aria-live="polite">
          <Link
            href="/learn/review"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium",
              due
                ? "bg-[var(--kind-problem)] text-[var(--tone-bad)]"
                : "text-muted-foreground hover:bg-[var(--lx-surface)]",
            )}
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Review{due ? ` · ${due} due` : ""}
          </Link>
          <span className="text-muted-foreground tabular-nums">
            {completed}/{lessons.length} done
          </span>
        </span>
      </div>

      {shown.map((m) => {
        const moduleLessons = modules[m.n].items.filter((i) => i.lesson);
        const done = moduleLessons.filter((i) => progress[i.slug]?.completedAt).length;
        return (
          <section key={m.id} aria-labelledby={`module-${m.id}`} className="space-y-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span
                aria-hidden="true"
                className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--lx-accent-soft)] text-sm font-bold text-[var(--lx-accent)] tabular-nums"
              >
                {m.n + 1}
              </span>
              <div className="min-w-0 flex-1">
                <h2 id={`module-${m.id}`} className="text-xl font-semibold tracking-tight">
                  <span className="sr-only">Module {m.n + 1}: </span>
                  {m.title}
                </h2>
                <p className="text-muted-foreground text-sm">{m.blurb}</p>
              </div>
              {moduleLessons.length > 0 && (
                <div className="flex w-40 flex-col gap-1">
                  <span className="text-muted-foreground text-right text-xs tabular-nums">
                    {done} of {moduleLessons.length} done
                  </span>
                  <Bar value={done / moduleLessons.length} />
                </div>
              )}
            </div>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {m.items.map((item) => (
                <li key={item.slug} className="grid">
                  <Tile item={item} progress={progress[item.slug]} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {!shown.length && (
        <p className="text-muted-foreground lx-card-soft p-6 text-sm">
          Nothing matches “{query}”. Try a single word such as cache, queue or shard.
        </p>
      )}
    </div>
  );
}

/** A single-destination card: the link wraps the article (no other controls inside). */
function Tile({ item, progress }: { item: CourseItem; progress?: LessonProgress }) {
  const lesson = item.lesson;
  const done = !!progress?.completedAt;
  return (
    <Link
      href={`/learn/${item.slug}`}
      className="group grid rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--lx-accent)]"
    >
      <article className="lx-card lx-hover flex flex-col gap-2 p-4">
        <p className="text-muted-foreground flex items-center gap-3 text-xs">
          {lesson ? (
            <>
              <span className="inline-flex items-center gap-1">
                <Layers className="size-3.5" aria-hidden="true" /> {lesson.steps} steps
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3.5" aria-hidden="true" /> {lesson.minutes} min
              </span>
            </>
          ) : (
            <span className="inline-flex items-center gap-1">
              <BookOpen className="size-3.5" aria-hidden="true" /> Reading card
            </span>
          )}
          {done && (
            <span className="ml-auto inline-flex items-center gap-1 font-medium text-[var(--tone-good)]">
              <CheckCircle2 className="size-4" aria-hidden="true" /> Done
            </span>
          )}
        </p>
        <h3 className="font-semibold tracking-tight group-hover:text-[var(--lx-accent)]">
          {item.title}
        </h3>
        <p className="line-clamp-3 text-sm text-[var(--lx-ink-soft)]">
          {lesson?.hook ?? item.summary}
        </p>
        <footer className="mt-auto space-y-2 pt-2">
          {lesson && progress && !done && <Bar value={(progress.maxStep + 1) / lesson.steps} />}
          {progress?.quizBest !== undefined && (
            <p className="text-muted-foreground text-xs tabular-nums">
              Quick check best: {progress.quizBest}/{progress.quizTotal}
            </p>
          )}
          <div className="flex flex-wrap gap-1">
            {item.kind === "pattern" && (
              <span className="rounded-md bg-[var(--kind-tradeoff)] px-1.5 py-0.5 text-[11px]">
                interview pattern
              </span>
            )}
            {item.tags.map((t) => (
              <span
                key={t}
                className="text-muted-foreground rounded-md bg-[var(--lx-sunken)] px-1.5 py-0.5 text-[11px]"
              >
                {t}
              </span>
            ))}
          </div>
        </footer>
      </article>
    </Link>
  );
}

function Bar({ value, className }: { value: number; className?: string }) {
  return (
    <div
      className={cn("h-1.5 overflow-hidden rounded-full bg-[var(--lx-line)]", className)}
      role="progressbar"
      aria-label="Progress"
      aria-valuenow={Math.round(value * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full bg-[var(--lx-accent)] transition-all"
        style={{ width: `${Math.min(100, value * 100)}%` }}
      />
    </div>
  );
}
