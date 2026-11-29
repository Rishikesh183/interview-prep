import { parse } from "yaml";
import { CATALOG } from "@/lib/catalog/components";
import {
  CourseSchema,
  LessonFileSchema,
  type Course,
  type Lesson,
  type LessonSummary,
} from "@/lib/schema";
import { buildFrames } from "./frames";

/** content/lessons as raw text: file name → contents. */
export type RawLessonFiles = Record<string, string>;

export type CourseValidation = { course: Course; lessons: Lesson[]; errors: string[] };

const issue = (e: { issues: { path: PropertyKey[]; message: string }[] }) =>
  `${e.issues[0]?.path.join(".")}: ${e.issues[0]?.message}`;

/**
 * Parses content/course.yaml and every lesson, and cross-checks them against the concept cards:
 * each card sits in exactly one module, each lesson matches a card, and every step's diagram
 * references resolve.
 */
export function validateCourse(
  courseText: string,
  files: RawLessonFiles,
  conceptSlugs: readonly string[],
): CourseValidation {
  const errors: string[] = [];
  let course: Course = { modules: [] };

  try {
    const parsed = CourseSchema.safeParse(parse(courseText));
    if (!parsed.success) errors.push(`course.yaml: ${issue(parsed.error)}`);
    else course = parsed.data;
  } catch (err) {
    errors.push(`course.yaml: invalid YAML (${(err as Error).message})`);
  }

  const placed = new Map<string, string>();
  const moduleIds = new Set<string>();
  for (const m of course.modules) {
    if (moduleIds.has(m.id)) errors.push(`course.yaml: duplicate module "${m.id}"`);
    moduleIds.add(m.id);
    for (const slug of m.concepts) {
      if (!conceptSlugs.includes(slug))
        errors.push(`course.yaml: module "${m.id}" lists unknown concept "${slug}"`);
      const prev = placed.get(slug);
      if (prev) errors.push(`course.yaml: "${slug}" is in both "${prev}" and "${m.id}"`);
      placed.set(slug, m.id);
    }
  }
  if (course.modules.length)
    for (const slug of conceptSlugs)
      if (!placed.has(slug)) errors.push(`course.yaml: concept "${slug}" is in no module`);

  const lessons: Lesson[] = [];
  for (const file of Object.keys(files).sort()) {
    const at = (msg: string) => errors.push(`lessons/${file}: ${msg}`);
    const m = file.match(/^([a-z0-9-]+)\.yaml$/);
    if (!m) {
      at("unexpected file (lessons are <concept-slug>.yaml)");
      continue;
    }
    const slug = m[1];
    if (!conceptSlugs.includes(slug)) at(`no concept card "${slug}"`);

    let raw: unknown;
    try {
      raw = parse(files[file]);
    } catch (err) {
      at(`invalid YAML (${(err as Error).message})`);
      continue;
    }
    const parsed = LessonFileSchema.safeParse(raw);
    if (!parsed.success) {
      at(issue(parsed.error));
      continue;
    }
    const lesson = { slug, ...parsed.data };
    const { nodes, edges } = lesson.diagram;

    const ids = [...nodes.map((n) => n.id), ...edges.map((e) => e.id)];
    if (new Set(ids).size !== ids.length) at("diagram: node and edge ids must be unique");
    const nodeIds = new Set(nodes.map((n) => n.id));
    for (const n of nodes) {
      if (!CATALOG[n.type]) at(`diagram: unknown type "${n.type}"`);
      // Longer text is clipped with "…" inside the 152-unit node box.
      if (n.label.length > 16) at(`diagram: label of "${n.id}" is over 16 characters`);
      if (n.sub && n.sub.length > 20) at(`diagram: sub of "${n.id}" is over 20 characters`);
    }
    for (const e of edges)
      if (!nodeIds.has(e.from) || !nodeIds.has(e.to)) at(`diagram: dangling edge "${e.id}"`);
    const cells = new Set<string>();
    for (const n of nodes) {
      const key = `${n.x},${n.y}`;
      if (cells.has(key)) at(`diagram: two nodes share position ${key}`);
      cells.add(key);
    }

    for (const e of buildFrames(lesson.diagram, lesson.steps).errors) at(e);
    lesson.quiz.forEach((q, i) => {
      if (q.answer >= q.options.length) at(`quiz ${i + 1}: answer index out of range`);
    });

    lessons.push(lesson);
  }

  return { course, lessons, errors };
}

export function summarizeLesson(l: Lesson): LessonSummary {
  return { slug: l.slug, title: l.title, hook: l.hook, minutes: l.minutes, steps: l.steps.length };
}

/** Concept slugs in course order (module by module). */
export function courseOrder(course: Course): string[] {
  return course.modules.flatMap((m) => m.concepts);
}
