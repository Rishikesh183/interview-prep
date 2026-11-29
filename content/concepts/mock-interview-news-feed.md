---
title: "Mock interview: a news feed"
tags: ["mock-interview", "news-feed", "fanout"]
components: []
related: ["fan-out-on-write", "hybrid-fan-out", "back-of-envelope-estimation"]
---

## What it is

A complete system design interview walked through stage by stage: designing the home feed of a social app, from clarifying questions to deep dives and wrap-up.

## When to use it

After the individual topics, to practise putting them together under time pressure in the order a real 45-minute interview follows.

## How it works

- **Requirements** (5 min): functional scope, non-functional targets, what is out of scope.
- **Estimation** (5 min): users, posts and reads per second, storage, fan-out work.
- **API** (5 min): the few endpoints that matter, with pagination.
- **High-level design** (10–15 min): the boxes and the read and write paths.
- **Deep dives** (10–15 min): the hardest parts, here fan-out, celebrities, ranking and failure handling.
- **Wrap-up** (5 min): bottlenecks, trade-offs, and what you would do next.

## Trade-offs

- Spending too long on requirements leaves no time for deep dives; skipping them leads to designing the wrong system.
- Go broad first, then deep where the interviewer steers.

## Interview one-liners

- "Let me confirm scope before I draw anything: home feed only, chronological first, ranking as a follow-up?"
- "The interesting problem here is fan-out for accounts with millions of followers."

## Common follow-up questions

- How would you add ranking?
- What happens when a celebrity posts?
- How would you make the feed work across regions?

## Further reading

- [Google SRE book: Handling overload](https://sre.google/sre-book/handling-overload/)
