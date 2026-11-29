"use client";

import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { getComponent } from "@/lib/catalog/components";
import {
  centerOf,
  edgeSegment,
  labelFits,
  NODE_H,
  NODE_W,
  viewBoxFor,
  type Frame,
  type Point,
} from "@/lib/lessons/frames";
import type { Lesson, Tone } from "@/lib/schema";

const TONE: Record<Tone, string> = {
  normal: "var(--tone-normal)",
  good: "var(--tone-good)",
  warn: "var(--tone-warn)",
  bad: "var(--tone-bad)",
};
/** Dot travel speed in SVG units per second. */
const SPEED = { slow: 95, normal: 170, fast: 290 } as const;

const reducedQuery = "(prefers-reduced-motion: reduce)";
function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(reducedQuery);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(reducedQuery).matches,
    () => false,
  );
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const textWidth = (s: string, size: number) => s.length * size * 0.58 + 16;

type Props = {
  diagram: Lesson["diagram"];
  frame: Frame;
  paused: boolean;
  /** Changes on "replay" to restart the dots. */
  replayKey: number;
  title: string;
};

export function LessonDiagram({ diagram, frame, paused, replayKey, title }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const reduced = useReducedMotion();
  const byId = useMemo(() => new Map(diagram.nodes.map((n) => [n.id, n])), [diagram]);
  const viewBox = useMemo(() => viewBoxFor(diagram.nodes), [diagram]);

  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    if (paused) el.pauseAnimations();
    else el.unpauseAnimations();
  }, [paused, frame, replayKey]);

  useEffect(() => {
    svg.current?.setCurrentTime(0);
  }, [replayKey]);

  const segments = new Map<string, { start: Point; end: Point }>();
  for (const id of frame.edges) {
    const e = diagram.edges.find((x) => x.id === id);
    const a = e && byId.get(e.from);
    const b = e && byId.get(e.to);
    if (a && b) segments.set(id, edgeSegment(centerOf(a), centerOf(b)));
  }
  const activeTone = new Map<string, Tone>();
  for (const f of frame.flows) if (!activeTone.has(f.edge)) activeTone.set(f.edge, f.tone);

  return (
    <svg
      ref={svg}
      viewBox={viewBox}
      role="img"
      aria-label={`Diagram: ${title}`}
      className="h-full w-full select-none"
      style={{ fontFamily: "var(--font-sans)" }}
    >
      <defs>
        {(Object.keys(TONE) as Tone[]).map((t) => (
          <marker
            key={t}
            id={`arrow-${t}`}
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L10,5 L0,10 z" style={{ fill: TONE[t] }} />
          </marker>
        ))}
        <marker
          id="arrow-idle"
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 z" style={{ fill: "var(--lx-line-strong)" }} />
        </marker>
      </defs>

      {/* Connectors */}
      {diagram.edges
        .filter((e) => segments.has(e.id))
        .map((e) => {
          const { start, end } = segments.get(e.id)!;
          const tone = activeTone.get(e.id);
          const isNew = frame.added.includes(e.id);
          return (
            <g key={e.id} className={isNew ? "lesson-fade" : undefined}>
              <line
                x1={start.x}
                y1={start.y}
                x2={end.x}
                y2={end.y}
                markerEnd={`url(#arrow-${tone ?? "idle"})`}
                style={{
                  stroke: tone ? TONE[tone] : "var(--lx-line-strong)",
                  strokeWidth: tone ? 2.5 : 1.75,
                  strokeDasharray: e.async ? "7 5" : undefined,
                  transition: "stroke 0.3s, stroke-width 0.3s",
                }}
              />
              {e.label &&
                labelFits(
                  Math.hypot(end.x - start.x, end.y - start.y),
                  textWidth(clip(e.label, 26), 10),
                ) && (
                  <EdgeLabel
                    text={clip(e.label, 26)}
                    at={{ x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 }}
                  />
                )}
            </g>
          );
        })}

      {/* Request dots */}
      {!reduced && (
        <g key={`flows-${replayKey}`}>
          {frame.flows.map((f, fi) => {
            const seg = segments.get(f.edge);
            if (!seg) return null;
            const [from, to] = f.back ? [seg.end, seg.start] : [seg.start, seg.end];
            const len = Math.hypot(to.x - from.x, to.y - from.y);
            const dur = Math.max(0.5, len / SPEED[f.speed]);
            const d = `M${from.x},${from.y} L${to.x},${to.y}`;
            return Array.from({ length: f.dots }, (_, i) => (
              <circle
                key={`${fi}-${i}`}
                r={5.5}
                style={{ fill: TONE[f.tone], stroke: "var(--lx-surface)", strokeWidth: 1.5 }}
              >
                <animateMotion
                  dur={`${dur.toFixed(2)}s`}
                  begin={`${(-(i * dur) / f.dots).toFixed(2)}s`}
                  repeatCount="indefinite"
                  path={d}
                />
              </circle>
            ));
          })}
        </g>
      )}

      {/* Components */}
      {diagram.nodes
        .filter((n) => frame.nodes.includes(n.id))
        .map((n) => {
          const def = getComponent(n.type);
          const Icon = def?.icon;
          const c = centerOf(n);
          const status = frame.status[n.id];
          const badge = frame.badges[n.id];
          const down = status === "down";
          const cat = def?.category ?? "infra";
          return (
            <g key={n.id} transform={`translate(${c.x - NODE_W / 2} ${c.y - NODE_H / 2})`}>
              <g className={frame.added.includes(n.id) ? "lesson-pop" : undefined}>
                {status === "hot" && (
                  <rect
                    className="lesson-pulse"
                    x={-8}
                    y={-8}
                    width={NODE_W + 16}
                    height={NODE_H + 16}
                    rx={16}
                    style={{ fill: "var(--tone-bad)" }}
                  />
                )}
                {status === "focus" && (
                  <rect
                    x={-7}
                    y={-7}
                    width={NODE_W + 14}
                    height={NODE_H + 14}
                    rx={17}
                    style={{
                      fill: "none",
                      stroke: "var(--lx-accent)",
                      strokeWidth: 2,
                      strokeDasharray: "5 4",
                    }}
                  />
                )}
                <g opacity={down ? 0.45 : 1}>
                  {/* soft lift under the card */}
                  <rect
                    y={3}
                    width={NODE_W}
                    height={NODE_H}
                    rx={10}
                    style={{ fill: "var(--lx-ink)", opacity: 0.07 }}
                  />
                  <rect
                    width={NODE_W}
                    height={NODE_H}
                    rx={10}
                    style={{
                      fill: "var(--lx-surface)",
                      stroke: `var(--edge-${cat})`,
                      strokeOpacity: 0.55,
                      strokeWidth: 1,
                    }}
                  />
                  {/* category accent bar */}
                  <rect
                    x={0.5}
                    y={0.5}
                    width={5}
                    height={NODE_H - 1}
                    rx={2.5}
                    style={{ fill: `var(--edge-${cat})` }}
                  />
                  <rect
                    x={11}
                    y={(NODE_H - 24) / 2}
                    width={24}
                    height={24}
                    rx={6}
                    style={{ fill: `var(--tile-${cat})` }}
                  />
                  {Icon && (
                    <Icon
                      x={15}
                      y={(NODE_H - 16) / 2}
                      width={16}
                      height={16}
                      strokeWidth={1.9}
                      style={{ color: `var(--edge-${cat})` }}
                      aria-hidden
                    />
                  )}
                  <text
                    x={42}
                    y={n.sub ? 25 : NODE_H / 2 + 4.5}
                    style={{ fill: "var(--lx-ink)", fontSize: 13, fontWeight: 650 }}
                  >
                    {clip(n.label, 16)}
                  </text>
                  {n.sub && (
                    <text x={42} y={41} style={{ fill: "var(--lx-muted)", fontSize: 10.5 }}>
                      {clip(n.sub, 20)}
                    </text>
                  )}
                </g>
                {down && (
                  <g
                    style={{ stroke: "var(--tone-bad)", strokeWidth: 3.5, strokeLinecap: "round" }}
                  >
                    <line
                      x1={NODE_W / 2 - 14}
                      y1={NODE_H / 2 - 14}
                      x2={NODE_W / 2 + 14}
                      y2={NODE_H / 2 + 14}
                    />
                    <line
                      x1={NODE_W / 2 + 14}
                      y1={NODE_H / 2 - 14}
                      x2={NODE_W / 2 - 14}
                      y2={NODE_H / 2 + 14}
                    />
                  </g>
                )}
                {badge && (
                  <Badge text={clip(badge.text, 30)} tone={badge.tone} x={NODE_W / 2} y={-4} />
                )}
              </g>
            </g>
          );
        })}

      {/* Badges on connectors */}
      {Object.entries(frame.badges)
        .filter(([id]) => segments.has(id))
        .map(([id, b]) => {
          const { start, end } = segments.get(id)!;
          return (
            <Badge
              key={id}
              text={clip(b.text, 30)}
              tone={b.tone}
              x={(start.x + end.x) / 2}
              y={(start.y + end.y) / 2 - 20}
            />
          );
        })}
    </svg>
  );
}

function EdgeLabel({ text, at }: { text: string; at: Point }) {
  const w = textWidth(text, 10);
  return (
    <g transform={`translate(${at.x - w / 2} ${at.y - 10})`}>
      <rect
        width={w}
        height={20}
        rx={10}
        style={{ fill: "var(--lx-surface)", stroke: "var(--lx-line-strong)", strokeWidth: 1 }}
      />
      <text
        x={w / 2}
        y={13.5}
        textAnchor="middle"
        style={{ fill: "var(--lx-ink-soft)", fontSize: 10, fontFamily: "var(--font-geist-mono)" }}
      >
        {text}
      </text>
    </g>
  );
}

function Badge({ text, tone, x, y }: { text: string; tone: Tone; x: number; y: number }) {
  const w = textWidth(text, 11);
  const fill = tone === "normal" ? "var(--lx-ink)" : TONE[tone];
  return (
    <g transform={`translate(${x - w / 2} ${y - 12})`} className="lesson-fade">
      <rect width={w} height={22} rx={11} style={{ fill }} />
      <text
        x={w / 2}
        y={15}
        textAnchor="middle"
        style={{ fill: "var(--lx-surface)", fontSize: 11, fontWeight: 650 }}
      >
        {text}
      </text>
    </g>
  );
}
