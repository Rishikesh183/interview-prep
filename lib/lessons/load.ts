import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { CONCEPT_SLUGS } from "@/lib/content/concepts";
import type { Course, Lesson } from "@/lib/schema";
import { validateCourse, type RawLessonFiles } from "./validate";

/** Server-only: content/course.yaml and content/lessons/<concept-slug>.yaml. */
export const COURSE_FILE = path.join(process.cwd(), "content", "course.yaml");
export const LESSONS_DIR = path.join(process.cwd(), "content", "lessons");

export function readLessonFiles(root = LESSONS_DIR): RawLessonFiles {
  if (!existsSync(root)) return {};
  return Object.fromEntries(
    readdirSync(root).map((f) => [f, readFileSync(path.join(root, f), "utf8")]),
  );
}

export function readCourseText(file = COURSE_FILE): string {
  return readFileSync(file, "utf8");
}

let cache: { course: Course; lessons: Lesson[] } | null = null;

export function loadCourse(): { course: Course; lessons: Lesson[] } {
  if (cache) return cache;
  const { course, lessons, errors } = validateCourse(
    readCourseText(),
    readLessonFiles(),
    CONCEPT_SLUGS,
  );
  if (errors.length) {
    throw new Error(`Invalid course content (run pnpm validate:content):\n${errors.join("\n")}`);
  }
  cache = { course, lessons };
  return cache;
}

export function getLesson(slug: string): Lesson | undefined {
  return loadCourse().lessons.find((l) => l.slug === slug);
}
