import type { Flow, Lesson, LessonStep, NodeStatus, Tone } from "@/lib/schema";

/** What the diagram shows at one step, after replaying every add/remove before it. */
export type Frame = {
  nodes: string[];
  edges: string[];
  /** Ids that became visible at this step (they animate in). */
  added: string[];
  flows: Flow[];
  status: Record<string, NodeStatus>;
  badges: Record<string, { text: string; tone: Tone }>;
};

type Diagram = Pick<Lesson, "diagram">["diagram"];

/**
 * Replays the steps in order. Adding a node also shows every non-manual edge whose two ends are
 * now visible; removing a node hides its edges. Errors (unknown ids, flows on hidden edges) are
 * reported, not thrown, so the validator can list them all.
 */
export function buildFrames(
  diagram: Diagram,
  steps: LessonStep[],
): { frames: Frame[]; errors: string[] } {
  const nodeIds = new Set(diagram.nodes.map((n) => n.id));
  const edgeById = new Map(diagram.edges.map((e) => [e.id, e]));
  const nodes = new Set<string>();
  const edges = new Set<string>();
  const frames: Frame[] = [];
  const errors: string[] = [];

  steps.forEach((step, i) => {
    const at = (msg: string) => errors.push(`step ${i + 1} ("${step.title}"): ${msg}`);
    const before = new Set([...nodes, ...edges]);

    for (const ref of step.remove) {
      if (nodeIds.has(ref)) {
        if (!nodes.delete(ref)) at(`removes "${ref}" which is not visible`);
      } else if (edgeById.has(ref)) {
        if (!edges.delete(ref)) at(`removes edge "${ref}" which is not visible`);
      } else at(`removes unknown id "${ref}"`);
    }
    for (const ref of step.add) {
      if (nodeIds.has(ref)) {
        if (nodes.has(ref)) at(`adds "${ref}" which is already visible`);
        nodes.add(ref);
      }
    }
    for (const ref of step.add) {
      if (nodeIds.has(ref)) continue;
      const edge = edgeById.get(ref);
      if (!edge) {
        at(`adds unknown id "${ref}"`);
        continue;
      }
      if (!nodes.has(edge.from) || !nodes.has(edge.to))
        at(`adds edge "${ref}" before both of its ends are visible`);
      else if (edges.has(ref)) at(`adds edge "${ref}" which is already visible`);
      edges.add(ref);
    }
    // Auto edges follow their endpoints.
    for (const edge of diagram.edges) {
      const ends = nodes.has(edge.from) && nodes.has(edge.to);
      if (!ends) edges.delete(edge.id);
      else if (!edge.manual && step.add.some((r) => r === edge.from || r === edge.to))
        edges.add(edge.id);
    }

    for (const flow of step.flows)
      if (!edges.has(flow.edge)) at(`flow on edge "${flow.edge}" which is not visible`);
    for (const ref of [...Object.keys(step.status), ...Object.keys(step.badges)])
      if (!nodes.has(ref) && !edges.has(ref)) at(`status/badge on "${ref}" which is not visible`);
    if (i === 0 && nodes.size === 0) at("the first step must add at least one node");

    frames.push({
      nodes: [...nodes],
      edges: [...edges],
      added: [...nodes, ...edges].filter((ref) => !before.has(ref)),
      flows: step.flows,
      status: step.status,
      badges: Object.fromEntries(
        Object.entries(step.badges).map(([ref, b]) => [
          ref,
          typeof b === "string" ? { text: b, tone: "normal" as const } : b,
        ]),
      ),
    });
  });

  return { frames, errors };
}

/** Diagram geometry, in SVG user units. */
export const CELL_W = 200;
export const CELL_H = 118;
export const NODE_W = 152;
export const NODE_H = 58;

export type Point = { x: number; y: number };

export const centerOf = (n: { x: number; y: number }): Point => ({
  x: n.x * CELL_W,
  y: n.y * CELL_H,
});

/** Where the segment from a box's centre towards `to` leaves the box (plus a small gap). */
export function exitPoint(from: Point, to: Point, gap = 6): Point {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy === 0) return from;
  const hw = NODE_W / 2 + gap;
  const hh = NODE_H / 2 + gap;
  const t = Math.min(
    dx === 0 ? Infinity : hw / Math.abs(dx),
    dy === 0 ? Infinity : hh / Math.abs(dy),
  );
  return { x: from.x + dx * t, y: from.y + dy * t };
}

/** Straight connector between two node boxes, clipped to their borders. */
export function edgeSegment(a: Point, b: Point): { start: Point; end: Point } {
  return { start: exitPoint(a, b), end: exitPoint(b, a) };
}

/** The box around every node in the lesson, so the frame never jumps between steps. */
export function diagramBounds(
  nodes: { x: number; y: number }[],
  pad = 44,
): { x: number; y: number; w: number; h: number } {
  const xs = nodes.map((n) => n.x * CELL_W);
  const ys = nodes.map((n) => n.y * CELL_H);
  return {
    x: Math.min(...xs) - NODE_W / 2 - pad,
    y: Math.min(...ys) - NODE_H / 2 - pad,
    w: Math.max(...xs) - Math.min(...xs) + NODE_W + pad * 2,
    h: Math.max(...ys) - Math.min(...ys) + NODE_H + pad * 2,
  };
}

export function viewBoxFor(nodes: { x: number; y: number }[], pad = 44): string {
  const b = diagramBounds(nodes, pad);
  return `${b.x} ${b.y} ${b.w} ${b.h}`;
}

/** Edge labels are drawn only when the connector is long enough to hold them. */
export const labelFits = (segmentLength: number, labelWidth: number) =>
  segmentLength >= labelWidth + 16;

/** Splits a "what changed" line into its marker and text. */
export function parseChange(line: string): {
  mark: "add" | "change" | "warn" | "result" | "note";
  text: string;
} {
  const marks = { "+": "add", "~": "change", "!": "warn", "=": "result", "#": "note" } as const;
  const m = line.match(/^([+~!=#])\s+(.*)$/);
  if (!m) return { mark: "note", text: line };
  return { mark: marks[m[1] as keyof typeof marks], text: m[2] };
}
