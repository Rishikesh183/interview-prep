# Learn course: interactive step-through lessons

The Learn tab is a course. Every concept card (`content/concepts/<slug>.md`) sits in one module of
`content/course.yaml`. A card that also has `content/lessons/<slug>.yaml` becomes an **interactive
lesson**: a diagram you step through while requests (animated dots) move, things break and get
fixed. Cards without a lesson render as reading cards. Learn uses its own scoped "blueprint" theme (`.learn-theme` in `app/globals.css`: cool navy, cyan accent, grid diagram stage).

Each lesson page has four parts:

1. **Player**: step pips coloured by step kind, an SVG diagram that changes per step, a narration
   card (kind tag, text, tip, "What changed" ledger), Back/Next, read-aloud. Keys: `←`/`→` steps,
   `Space` pauses traffic, `R` replays, `F` goes full screen. Finishing shows the takeaways. `?step=N` deep-links to a step.
2. **Quick check**: multiple-choice questions with explanations; the best score is saved.
3. **Interview corner**: questions to ask, lines to say, follow-ups (flip cards), red flags,
   numbers to know.
4. **Cheat sheet**: the original concept card, collapsed.

Progress (current step, furthest step, completion, best quiz score) is local-only, in the Dexie
`lessons` table (version 7). It is not synced.

**Review** (`/learn/review`): every quick-check question answered wrong is saved in the Dexie
`quizReviews` table (version 8) and is due immediately. Answering it correctly in review pushes it
out 1, then 3, then 7 days; one more correct answer retires it, and a wrong answer starts over
(`lib/lessons/review.ts`). The course map shows how many are due.

**Mock interviews** (module "Mock interviews") are lessons whose steps carry a `stage` label and a
`yourTurn` question. Until the learner reveals the answer, the narration is hidden and the diagram
stays on the previous step.

## Phases

| Phase | Scope | Status |
| --- | --- | --- |
| 1 | Engine, scoped Learn theme, course map, progress, quiz, interview corner; 4 pilot lessons (load balancing, caching, sharding, queues and streams) | done |
| 2 | Convert the rest of module 01–02 (scalability basics, estimation, API design, CDN, cache stampede, indexing, search indexes) | done |
| 3 | Modules 03–04 (data and consistency) | done |
| 4 | Modules 05–07 (async, resilience, frontend) | done |
| 5 | Interview extras: new topics (DNS and proxies, auth and sessions, multi-region, deployment strategies), a mock interview (news feed) with "your turn" steps, spaced review of quiz misses | done |

## Authoring a lesson

Create `content/lessons/<concept-slug>.yaml`. The schema is `LessonFileSchema` in
`lib/schema/lesson.ts`; `pnpm validate:content` checks every lesson, and the build runs it.

```yaml
title: Caching
hook: One line for the course map.
minutes: 9
learn: [2–6 bullet points for "You'll learn"]

diagram:
  nodes:   # x / y are grid cells (fractions allowed); type is a catalog type
    - { id: app, type: service, label: Product API, sub: optional 2nd line, x: 1, y: 1 }
  edges:
    - { id: app-db, from: app, to: db, label: SELECT }
    - { id: direct, from: users, to: app1, manual: true }   # only shown when a step adds it
    - { id: q-w, from: queue, to: worker, async: true }      # dashed

steps:
  - title: Short headline
    kind: setup | problem | insight | technique | tradeoff | case | solution | recap
    body: >-
      2–4 sentences of markdown (bold, italics, `code`).
    add: [ids]        # nodes/edges that appear now and stay until removed
    remove: [ids]
    flows:            # animated dots along visible edges
      - { edge: app-db, dots: 3, speed: fast, tone: warn, back: false }
    status: { db: hot }            # hot | down | focus  (this step only)
    badges: { db: { text: CPU 95%, tone: bad } }   # or just a string
    metrics: [{ label: p99, value: 900 ms, tone: bad }]
    changes: ["+ added", "~ changed", "! warning", "= result", "# note"]
    tip: The one sentence to remember.
    stage: "Stage 2 of 6 · Estimation · ~5 min"   # optional, mock interviews
    yourTurn: A question answered before the step is revealed.   # optional

takeaways: [...]
quiz: [{ q, options (2–4), answer (index), why }]
interview: { ask: [...], say: [...], followUps: [{ q, a }], redFlags: [...], numbers: [...] }
```

Rules the validator enforces:

- The file name matches a concept slug; the concept is in `course.yaml`.
- Node types exist in the catalog; ids are unique; no two nodes share a grid cell.
- Adding a node shows every non-`manual` edge whose two ends are now visible; removing a node hides
  its edges. A manual edge can only be added once both ends are visible.
- Flows, statuses and badges may only point at things visible in that step.
- Quiz answers index a real option.

Style: write in our own words (never copy another course), keep each step to one idea, and end
with a `recap` step. Quote YAML strings that contain `, ` inside `{ }` or `[ ]`, and lines that
start with `!` or `#`.
