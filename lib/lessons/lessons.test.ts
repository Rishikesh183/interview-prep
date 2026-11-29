import { describe, expect, it } from "vitest";
import { CONCEPT_SLUGS } from "@/lib/content/concepts";
import { LessonFileSchema, type LessonStep } from "@/lib/schema";
import { buildFrames, edgeSegment, NODE_H, NODE_W, parseChange } from "./frames";
import { readCourseText, readLessonFiles } from "./load";
import { courseOrder, validateCourse } from "./validate";

const diagram = {
  nodes: [
    { id: "a", type: "service", label: "A", x: 0, y: 0 },
    { id: "b", type: "service", label: "B", x: 1, y: 0 },
    { id: "c", type: "sql_db", label: "C", x: 2, y: 0 },
  ],
  edges: [
    { id: "ab", from: "a", to: "b", async: false, manual: false },
    { id: "bc", from: "b", to: "c", async: false, manual: false },
    { id: "ac", from: "a", to: "c", async: false, manual: true },
  ],
};

const step = (s: Partial<LessonStep>): LessonStep => ({
  title: "t",
  kind: "setup",
  body: "b",
  add: [],
  remove: [],
  flows: [],
  status: {},
  badges: {},
  metrics: [],
  changes: [],
  ...s,
});

describe("lesson frames", () => {
  it("adds auto edges with their endpoints, keeps manual ones hidden until added", () => {
    const { frames, errors } = buildFrames(diagram, [
      step({ add: ["a", "c"] }),
      step({ add: ["b"] }),
      step({ add: ["ac"] }),
      step({ remove: ["b"] }),
    ]);
    expect(errors).toEqual([]);
    expect(frames[0].edges).toEqual([]);
    expect(frames[1].edges.sort()).toEqual(["ab", "bc"]);
    expect(frames[1].added.sort()).toEqual(["ab", "b", "bc"]);
    expect(frames[2].edges.sort()).toEqual(["ab", "ac", "bc"]);
    expect(frames[3].nodes.sort()).toEqual(["a", "c"]);
    expect(frames[3].edges).toEqual(["ac"]);
  });

  it("reports unknown ids, hidden flows and premature edges", () => {
    const { errors } = buildFrames(diagram, [
      step({
        add: ["a", "zz", "bc"],
        flows: [{ edge: "ab", back: false, tone: "normal", dots: 1, speed: "normal" }],
      }),
      step({ badges: { c: "hi" } }),
    ]);
    const text = errors.join("\n");
    expect(text).toMatch(/unknown id "zz"/);
    expect(text).toMatch(/edge "bc" before both of its ends/);
    expect(text).toMatch(/flow on edge "ab"/);
    expect(text).toMatch(/badge on "c"/);
  });

  it("normalises string badges", () => {
    const { frames } = buildFrames(diagram, [step({ add: ["a"], badges: { a: "hello" } })]);
    expect(frames[0].badges.a).toEqual({ text: "hello", tone: "normal" });
  });

  it("clips connectors to node borders", () => {
    const { start, end } = edgeSegment({ x: 0, y: 0 }, { x: 200, y: 0 });
    expect(start.x).toBeCloseTo(NODE_W / 2 + 6);
    expect(end.x).toBeCloseTo(200 - NODE_W / 2 - 6);
    const v = edgeSegment({ x: 0, y: 0 }, { x: 0, y: 300 });
    expect(v.start.y).toBeCloseTo(NODE_H / 2 + 6);
  });

  it("parses change markers", () => {
    expect(parseChange("+ added")).toEqual({ mark: "add", text: "added" });
    expect(parseChange("! careful")).toEqual({ mark: "warn", text: "careful" });
    expect(parseChange("plain")).toEqual({ mark: "note", text: "plain" });
  });
});

describe("course content", () => {
  const { course, lessons, errors } = validateCourse(
    readCourseText(),
    readLessonFiles(),
    CONCEPT_SLUGS,
  );

  it("is valid and places every concept card in exactly one module", () => {
    expect(errors).toEqual([]);
    expect(courseOrder(course).sort()).toEqual([...CONCEPT_SLUGS].sort());
  });

  it("ships the pilot interactive lessons", () => {
    expect(lessons.map((l) => l.slug).sort()).toEqual(
      expect.arrayContaining([
        "caching-strategies",
        "load-balancing",
        "message-queues-vs-streams",
        "sharding-partitioning",
      ]),
    );
    for (const l of lessons) {
      expect(l.steps.at(-1)?.kind, l.slug).toBe("recap");
      expect(l.quiz.length, l.slug).toBeGreaterThanOrEqual(3);
    }
  });

  it("mock interviews are staged and ask the learner first", () => {
    const mock = lessons.find((l) => l.slug === "mock-interview-news-feed")!;
    expect(mock.steps.filter((s) => s.stage).length).toBeGreaterThanOrEqual(6);
    expect(mock.steps.filter((s) => s.yourTurn).length).toBeGreaterThanOrEqual(5);
    expect(course.modules.find((m) => m.id === "mock")?.concepts).toContain(mock.slug);
  });

  it("every topic in the course is an interactive lesson", () => {
    const have = new Set(lessons.map((l) => l.slug));
    for (const slug of courseOrder(course)) expect(have.has(slug), slug).toBe(true);
  });

  it("rejects a concept missing from the course and a bad quiz answer", () => {
    const text = readCourseText().replace("      - cdn\n", "");
    const { slug, ...rest } = structuredClone(lessons[0]);
    const lesson = LessonFileSchema.parse(rest);
    lesson.quiz[0].answer = 9;
    // JSON is valid YAML, so a lesson can be round-tripped through it.
    const { errors } = validateCourse(
      text,
      { ...readLessonFiles(), [`${slug}.yaml`]: JSON.stringify(lesson) },
      CONCEPT_SLUGS,
    );
    expect(errors.join("\n")).toMatch(/concept "cdn" is in no module/);
    expect(errors.join("\n")).toMatch(/answer index out of range/);
  });

  it("rejects lessons without a concept card", () => {
    const { errors } = validateCourse(readCourseText(), { "nope.yaml": "title: x" }, CONCEPT_SLUGS);
    expect(errors.join("\n")).toMatch(/no concept card "nope"/);
  });
});
