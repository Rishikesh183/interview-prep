---
title: "Deployment strategies"
tags: ["reliability", "operations"]
components: ["load_balancer", "monitoring"]
related: ["observability", "fault-tolerance-retries", "load-balancing"]
---

## What it is

The ways a new version of a service replaces the old one in production, chosen so that bad releases are caught early and rolled back quickly without downtime.

## When to use it

Every production system. Interviewers ask how you would ship a risky change, migrate a schema, or roll back.

## How it works

- **Rolling**: replace instances a few at a time behind the load balancer; simple, but old and new versions run side by side.
- **Blue-green**: bring up a full new environment, then switch traffic at once; instant rollback by switching back.
- **Canary**: send 1–5% of traffic to the new version, compare error rates and latency, then widen or roll back automatically.
- **Feature flags** separate deploying code from releasing a feature, and act as a kill switch.
- **Schema changes** use expand-and-contract: add new columns, write both, backfill, switch reads, then remove old columns, so every step is compatible with the running versions.

## Trade-offs

- Blue-green doubles capacity during the switch; canaries need good metrics to judge.
- Old and new versions overlap, so APIs, events and schemas must stay compatible both ways.
- Flags left in the code too long become hidden complexity.

## Interview one-liners

- "We canary to 5% for 15 minutes with automatic rollback on error-rate regression."
- "Schema changes are expand-and-contract, so a rollback never breaks the database."

## Common follow-up questions

- How do you roll back a release that already migrated the database?
- What metrics decide whether a canary continues?
- How do long-lived connections (WebSockets) behave during deploys?

## Further reading

- [Google SRE Workbook: Canarying releases](https://sre.google/workbook/canarying-releases/)
