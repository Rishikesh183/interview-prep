import { conceptSummaries } from "@/lib/concepts/load";
import type { ConceptSummary, CourseModule, LessonSummary } from "@/lib/schema";
import { loadCourse } from "./load";
import { courseOrder, summarizeLesson } from "./validate";

export type CourseEntry = ConceptSummary & { lesson?: LessonSummary };

/** Server-only: every module with its concept cards, in course order. */
export function courseMap(): (Omit<CourseModule, "concepts"> & { items: CourseEntry[] })[] {
  const { course, lessons } = loadCourse();
  const cards = new Map(conceptSummaries().map((c) => [c.slug, c]));
  const lessonBy = new Map(lessons.map((l) => [l.slug, summarizeLesson(l)]));
  return course.modules.map(({ concepts, ...m }) => ({
    ...m,
    items: concepts.flatMap((slug) => {
      const card = cards.get(slug);
      return card ? [{ ...card, lesson: lessonBy.get(slug) }] : [];
    }),
  }));
}

/** Where a concept sits in the course, and what comes next. */
export function coursePosition(slug: string) {
  const { course, lessons } = loadCourse();
  const order = courseOrder(course);
  const i = order.indexOf(slug);
  const moduleIndex = course.modules.findIndex((m) => m.concepts.includes(slug));
  const titles = new Map(conceptSummaries().map((c) => [c.slug, c.title]));
  const interactive = new Set(lessons.map((l) => l.slug));
  const entry = (s: string | undefined) =>
    s ? { slug: s, title: titles.get(s) ?? s, interactive: interactive.has(s) } : undefined;
  return {
    module: course.modules[moduleIndex],
    moduleNumber: moduleIndex + 1,
    index: i,
    total: order.length,
    prev: entry(order[i - 1]),
    next: entry(order[i + 1]),
  };
}
