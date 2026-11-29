"use client";

import {
  Calculator,
  MessageCircleQuestion,
  MessageSquareQuote,
  OctagonAlert,
  Swords,
} from "lucide-react";
import { useState } from "react";
import type { InterviewCorner as Corner } from "@/lib/schema";
import { cn } from "@/lib/utils";

/** What to ask, what to say, the follow-ups to expect and the mistakes to avoid. */
export function InterviewCorner({ corner }: { corner: Corner }) {
  return (
    <section aria-labelledby="interview-title" className="space-y-4">
      <div>
        <h2 id="interview-title" className="font-mono text-xl font-semibold">
          Interview corner
        </h2>
        <p className="text-muted-foreground text-sm">
          How this topic comes up in a real interview, and how to answer like you have built it.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Panel icon={MessageCircleQuestion} title="Ask before you design" tint="var(--kind-setup)">
          <ul className="space-y-1.5 text-sm">
            {corner.ask.map((a, i) => (
              <li key={i} className="flex gap-2">
                <span className="font-mono text-[var(--tone-normal)]">?</span>
                {a}
              </li>
            ))}
          </ul>
        </Panel>
        <Panel icon={MessageSquareQuote} title="Say it like this" tint="var(--kind-technique)">
          <ul className="space-y-2 text-sm">
            {corner.say.map((s, i) => (
              <li key={i} className="border-l-[3px] border-[var(--tone-good)] pl-3 italic">
                {s}
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel icon={Swords} title="Follow-ups they will throw at you" tint="var(--kind-case)">
        <p className="text-muted-foreground -mt-1 mb-3 text-xs">
          Answer out loud first, then flip the card.
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          {corner.followUps.map((f, i) => (
            <FlipCard key={i} q={f.q} a={f.a} />
          ))}
        </div>
      </Panel>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel icon={OctagonAlert} title="Red flags" tint="var(--kind-problem)">
          <ul className="space-y-1.5 text-sm">
            {corner.redFlags.map((r, i) => (
              <li key={i} className="flex gap-2">
                <span className="font-mono font-bold text-[var(--tone-bad)]">✕</span>
                {r}
              </li>
            ))}
          </ul>
        </Panel>
        {corner.numbers.length > 0 && (
          <Panel icon={Calculator} title="Numbers to know" tint="var(--kind-insight)">
            <ul className="space-y-1.5 font-mono text-[12.5px]">
              {corner.numbers.map((n, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-[var(--rust)]">≈</span>
                  {n}
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>
    </section>
  );
}

function Panel({
  icon: Icon,
  title,
  tint,
  children,
}: {
  icon: typeof Swords;
  title: string;
  tint: string;
  children: React.ReactNode;
}) {
  return (
    <div className="paper-card-soft p-4">
      <h3 className="mb-3 flex items-center gap-2 font-mono text-sm font-semibold">
        <span
          className="flex size-7 items-center justify-center rounded-lg border-[1.5px] border-[var(--ink)]"
          style={{ background: tint }}
        >
          <Icon className="size-4" />
        </span>
        {title}
      </h3>
      {children}
    </div>
  );
}

function FlipCard({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <button
      type="button"
      onClick={() => setOpen((o) => !o)}
      aria-expanded={open}
      className={cn(
        "flex min-h-36 flex-col gap-2 rounded-xl border-[1.5px] border-[var(--ink)] p-3 text-left text-sm transition-all hover:-translate-y-0.5",
        open
          ? "bg-[var(--card)] shadow-[3px_3px_0_var(--tone-good)]"
          : "bg-[var(--sheet)] shadow-[3px_3px_0_var(--ink)]",
      )}
    >
      <span className="font-medium">{q}</span>
      {open ? (
        <span className="lesson-rise text-[var(--ink-soft)]">{a}</span>
      ) : (
        <span className="text-muted-foreground mt-auto font-mono text-[11px]">tap to reveal →</span>
      )}
    </button>
  );
}
