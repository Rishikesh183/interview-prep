import { ArrowLeft, ArrowRight, BookOpen, Clock, PlayCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { GraphViewer } from "@/components/canvas/GraphViewer";
import { Markdown } from "@/components/content/Markdown";
import { InterviewCorner } from "@/components/learn/InterviewCorner";
import { LessonPlayer } from "@/components/learn/LessonPlayer";
import { QuickCheck } from "@/components/learn/QuickCheck";
import { CATALOG } from "@/lib/catalog/components";
import { getConcept, loadConcepts } from "@/lib/concepts/load";
import { coursePosition } from "@/lib/lessons/course";
import { getLesson } from "@/lib/lessons/load";
import { loadProblems } from "@/lib/problems/load";

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return loadConcepts().map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const card = getConcept((await params).slug);
  return { title: card ? `${card.title} · Learn` : "Not found" };
}

export default async function ConceptPage({ params }: Params) {
  const { slug } = await params;
  const card = getConcept(slug);
  if (!card) notFound();
  const lesson = getLesson(slug);
  const pos = coursePosition(slug);
  const related = card.related.map(getConcept).filter((c) => c !== undefined);
  const usedBy = loadProblems().filter((p) => p.prerequisites.includes(card.slug));

  const links = (
    <div className="grid gap-4 md:grid-cols-3">
      {card.components.length > 0 && (
        <Section title="Components">
          {card.components.map((t) => (
            <li key={t}>{CATALOG[t]?.label ?? t}</li>
          ))}
        </Section>
      )}
      {related.length > 0 && (
        <Section title="Related">
          {related.map((c) => (
            <li key={c.slug}>
              <Link href={`/learn/${c.slug}`} className="text-[var(--rust)] hover:underline">
                {c.title}
              </Link>
            </li>
          ))}
        </Section>
      )}
      {usedBy.length > 0 && (
        <Section title="Practise it">
          {usedBy.map((p) => (
            <li key={p.id}>
              <Link href={`/problems/${p.id}`} className="text-[var(--rust)] hover:underline">
                {p.number}. {p.title}
              </Link>
            </li>
          ))}
        </Section>
      )}
    </div>
  );

  return (
    <div className="learn-paper min-h-screen">
      <AppHeader />
      <main className="mx-auto max-w-6xl space-y-12 px-4 py-8">
        <header className="space-y-3">
          <Link
            href="/learn"
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 font-mono text-xs"
          >
            <ArrowLeft className="size-3" /> Course
            {pos.module && (
              <>
                {" "}
                · Module {String(pos.moduleNumber).padStart(2, "0")} · {pos.module.title}
              </>
            )}
          </Link>
          <h1 className="font-mono text-3xl font-semibold tracking-tight">
            {lesson?.title ?? card.title}
          </h1>
          <p className="max-w-2xl text-[15px] text-[var(--ink-soft)]">
            {lesson?.hook ?? card.summary}
          </p>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            {lesson ? (
              <>
                <Chip>
                  <PlayCircle className="size-3" /> Interactive · {lesson.steps.length} steps
                </Chip>
                <Chip>
                  <Clock className="size-3" /> {lesson.minutes} min
                </Chip>
              </>
            ) : (
              <Chip>
                <BookOpen className="size-3" /> Reading card
              </Chip>
            )}
            {card.kind === "pattern" && <Chip>Interview pattern</Chip>}
            {card.tags.map((t) => (
              <span key={t} className="bg-muted rounded px-1.5 py-0.5">
                {t}
              </span>
            ))}
          </div>
          {lesson && (
            <div className="paper-card-soft mt-2 p-4">
              <h2 className="text-muted-foreground mb-2 font-mono text-[11px] font-semibold tracking-wider uppercase">
                You’ll learn
              </h2>
              <ul className="grid gap-1.5 text-sm sm:grid-cols-2">
                {lesson.learn.map((l) => (
                  <li key={l} className="flex gap-2">
                    <span className="text-[var(--rust)]">→</span>
                    {l}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </header>

        {lesson ? (
          <>
            <LessonPlayer lesson={lesson} next={pos.next} />
            <QuickCheck slug={lesson.slug} quiz={lesson.quiz} />
            <InterviewCorner corner={lesson.interview} />
            <details className="paper-card-soft group p-4">
              <summary className="cursor-pointer font-mono text-sm font-semibold">
                Cheat sheet: the full reference card
              </summary>
              <Markdown className="mt-4">{card.body}</Markdown>
            </details>
            {links}
          </>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1fr_260px]">
            <article className="paper-card min-w-0 space-y-6 p-6">
              <p className="rounded-lg border-[1.5px] border-dashed border-[var(--rust)] bg-[var(--sheet)] px-3 py-2 text-xs">
                This topic is a reading card for now. Its step-through lesson is on the way.
              </p>
              {card.graph && (
                <div
                  className={`${card.kind === "pattern" ? "h-[400px]" : "h-[300px]"} overflow-hidden rounded-lg border bg-[var(--sheet)]`}
                >
                  <GraphViewer graph={card.graph} />
                </div>
              )}
              <Markdown>{card.body}</Markdown>
            </article>
            <aside className="space-y-6 text-sm [&>div]:grid-cols-1">{links}</aside>
          </div>
        )}

        <nav
          aria-label="Course navigation"
          className="flex flex-wrap justify-between gap-3 border-t-[1.5px] border-[var(--ink)] pt-4"
        >
          {pos.prev ? (
            <Link href={`/learn/${pos.prev.slug}`} className="group text-sm">
              <span className="text-muted-foreground block font-mono text-[11px]">Previous</span>
              <span className="inline-flex items-center gap-1 font-medium">
                <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-1" />
                {pos.prev.title}
              </span>
            </Link>
          ) : (
            <span />
          )}
          {pos.next && (
            <Link href={`/learn/${pos.next.slug}`} className="group text-right text-sm">
              <span className="text-muted-foreground block font-mono text-[11px]">
                Next {pos.next.interactive ? "· interactive" : ""}
              </span>
              <span className="inline-flex items-center gap-1 font-medium">
                {pos.next.title}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          )}
        </nav>
      </main>
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[var(--ink)] bg-[var(--card)] px-2 py-0.5">
      {children}
    </span>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="paper-card-soft p-4">
      <h2 className="text-muted-foreground mb-2 font-mono text-[11px] font-semibold tracking-wider uppercase">
        {title}
      </h2>
      <ul className="space-y-1 text-sm">{children}</ul>
    </div>
  );
}
