import { readConceptFiles } from "@/lib/concepts/load";
import { validateConcepts } from "@/lib/content/conceptCards";
import { CONCEPT_SLUGS } from "@/lib/content/concepts";
import { readCourseText, readLessonFiles } from "@/lib/lessons/load";
import { validateCourse } from "@/lib/lessons/validate";
import { readProblemDirs } from "@/lib/problems/load";
import { validateContent } from "@/lib/problems/validate";

const { problems, errors } = validateContent(readProblemDirs(), { requireWalkthroughs: true });
const cards = validateConcepts(readConceptFiles());
errors.push(...cards.errors);
const learn = validateCourse(readCourseText(), readLessonFiles(), CONCEPT_SLUGS);
errors.push(...learn.errors);

if (errors.length) {
  console.error(`✗ ${errors.length} content error(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

const tests = problems.flatMap((p) => p.tests);
const core = tests.filter((t) => t.kind === "core").length;
const solutions = problems.flatMap((p) => p.references);
const diagrams = solutions.filter((s) => s.graph).length;
console.log(
  `✓ ${problems.length} problems, ${tests.length} tests (${core} core), ` +
    `${solutions.length} solutions (${diagrams} with diagrams, ${solutions.filter((s) => s.walkthrough).length} guided walkthroughs) — every diagram passes its core tests.`,
);
console.log(
  `✓ ${cards.concepts.length} concept cards (${cards.concepts.filter((c) => c.graph).length} with diagrams) cover every catalog component.`,
);
console.log(
  `✓ ${learn.course.modules.length} course modules, ${learn.lessons.length} interactive lessons ` +
    `(${learn.lessons.reduce((n, l) => n + l.steps.length, 0)} steps).`,
);
