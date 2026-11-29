"use client";

import { ArrowRight, BookOpen, CheckCircle2, PlayCircle, Search } from "lucide-react";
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
    <div className="space-y-10">
      {/* Hero */}
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-end">
        <div className="space-y-3">
          <p className="font-mono text-xs tracking-widest text-[var(--rust)] uppercase">
            The SysDesign course
          </p>
          <h1 className="font-mono text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">
            Learn system design one step at a time.
          </h1>
          <p className="max-w-xl text-[15px] text-[var(--ink-soft)]">
            Each interactive lesson is a diagram you step through: watch requests move, see what
            breaks, then fix it. Every topic ends with a quick check and an interview corner, so you
            know what to ask, what to say and which follow-ups to expect.
          </p>
          <p className="text-muted-foreground font-mono text-xs">
            {modules.length} modules · {lessons.length} interactive lessons · {steps} steps ·{" "}
            {all.length} concepts
          </p>
        </div>
        {resume && (
          <Link
            href={`/learn/${resume.item.slug}`}
            className="paper-card group block p-5 transition-transform hover:-translate-y-0.5"
          >
            <p className="font-mono text-[11px] tracking-widest text-[var(--rust)] uppercase">
              {resume.label}
            </p>
            <p className="mt-1 font-mono text-lg font-semibold">{resume.item.title}</p>
            <p className="text-muted-foreground mt-1 line-clamp-2 text-sm">
              {resume.item.lesson?.hook}
            </p>
            {resume.p && resume.item.lesson && (
              <Bar value={(resume.p.maxStep + 1) / resume.item.lesson.steps} className="mt-3" />
            )}
            <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium">
              {resume.p ? `Step ${resume.p.step + 1} of ${resume.item.lesson?.steps}` : "Begin"}
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
            </span>
          </Link>
        )}
      </div>

      {/* Search + filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            type="search"
            aria-label="Search the course"
            placeholder="Search caching, sharding, fan-out…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="bg-[var(--card)] pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1">
          {FILTERS.map(([value, label]) => (
            <Button
              key={value}
              size="sm"
              variant={filter === value ? "secondary" : "ghost"}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={cn(filter === value && "border-[1.5px] border-[var(--ink)]")}
            >
              {label}
            </Button>
          ))}
        </div>
        <span className="ml-auto flex items-center gap-3 font-mono text-xs" aria-live="polite">
          <Link
            href="/learn/review"
            className={cn(
              "rounded-full border-[1.5px] px-2.5 py-0.5",
              due
                ? "border-[var(--ink)] bg-[var(--kind-problem)] font-semibold"
                : "text-muted-foreground border-[var(--line-strong)]",
            )}
          >
            Review{due ? ` · ${due} due` : ""}
          </Link>
          <span className="text-muted-foreground">
            {completed}/{lessons.length} lessons done
          </span>
        </span>
      </div>

      {shown.map((m) => {
        const moduleLessons = modules[m.n].items.filter((i) => i.lesson);
        const done = moduleLessons.filter((i) => progress[i.slug]?.completedAt).length;
        return (
          <section key={m.id} aria-labelledby={`module-${m.id}`} className="space-y-4">
            <div className="flex flex-wrap items-end gap-x-4 gap-y-1 border-b-[1.5px] border-[var(--ink)] pb-2">
              <span className="font-mono text-4xl leading-none font-bold text-[var(--rust)]">
                {String(m.n + 1).padStart(2, "0")}
              </span>
              <div className="min-w-0 flex-1">
                <h2 id={`module-${m.id}`} className="font-mono text-xl font-semibold">
                  {m.title}
                </h2>
                <p className="text-muted-foreground text-sm">{m.blurb}</p>
              </div>
              {moduleLessons.length > 0 && (
                <span className="text-muted-foreground font-mono text-xs">
                  {done}/{moduleLessons.length} interactive done
                </span>
              )}
            </div>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {m.items.map((item) => (
                <li key={item.slug}>
                  <Tile item={item} progress={progress[item.slug]} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {!shown.length && (
        <p className="text-muted-foreground paper-card-soft border-dashed p-6 text-sm">
          Nothing matches “{query}”. Try a single word such as cache, queue or shard.
        </p>
      )}
    </div>
  );
}

function Tile({ item, progress }: { item: CourseItem; progress?: LessonProgress }) {
  const lesson = item.lesson;
  const done = !!progress?.completedAt;
  return (
    <Link
      href={`/learn/${item.slug}`}
      className={cn(
        "group flex h-full flex-col gap-2 p-4 transition-transform hover:-translate-y-0.5",
        lesson ? "paper-card" : "paper-card-soft hover:border-[var(--ink)]",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        {lesson ? (
          <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[var(--ink)] bg-[var(--kind-technique)] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase">
            <PlayCircle className="size-3" /> Interactive · {lesson.steps} steps · {lesson.minutes}{" "}
            min
          </span>
        ) : (
          <span className="text-muted-foreground inline-flex items-center gap-1 font-mono text-[10px] uppercase">
            <BookOpen className="size-3" /> Reading card
          </span>
        )}
        {done && <CheckCircle2 className="size-5 text-[var(--tone-good)]" aria-label="Completed" />}
      </div>
      <span className="font-mono font-semibold">{item.title}</span>
      <p className="line-clamp-3 text-sm text-[var(--ink-soft)]">{lesson?.hook ?? item.summary}</p>
      <div className="mt-auto space-y-2 pt-1">
        {lesson && progress && !done && <Bar value={(progress.maxStep + 1) / lesson.steps} />}
        {progress?.quizBest !== undefined && (
          <p className="text-muted-foreground font-mono text-[10px]">
            quick check {progress.quizBest}/{progress.quizTotal}
          </p>
        )}
        <div className="flex flex-wrap gap-1">
          {item.kind === "pattern" && (
            <span className="rounded bg-[var(--kind-case)] px-1.5 py-0.5 text-[10px]">
              interview pattern
            </span>
          )}
          {item.tags.map((t) => (
            <span key={t} className="bg-muted rounded px-1.5 py-0.5 text-[10px]">
              {t}
            </span>
          ))}
        </div>
      </div>
    </Link>
  );
}

function Bar({ value, className }: { value: number; className?: string }) {
  return (
    <div
      className={cn(
        "h-2 overflow-hidden rounded-full border border-[var(--ink)] bg-[var(--sheet)]",
        className,
      )}
      role="progressbar"
      aria-valuenow={Math.round(value * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full bg-[var(--rust)] transition-all"
        style={{ width: `${Math.min(100, value * 100)}%` }}
      />
    </div>
  );
}
