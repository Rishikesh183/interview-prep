---
title: "Multi-region architecture"
tags: ["reliability", "distributed-systems"]
components: ["dns", "sql_db"]
related: ["replication", "cap-pacelc", "dns-and-proxies"]
---

## What it is

Running a system in more than one geographic region so users are served nearby and the product survives the loss of an entire region.

## When to use it

When users are spread across continents and latency matters, when the business needs to survive a regional outage, or when data must stay in a particular country.

## How it works

- **Active-passive**: one region serves traffic; another holds replicas and takes over on failure. Simpler, but failover takes minutes and the standby must be tested.
- **Active-active**: every region serves users. Reads are local; writes need a strategy.
- Write strategies: a **single home region** per record (often by user), **multi-leader** replication with conflict resolution, or a globally consistent database that pays cross-region latency.
- **Global routing** (latency-based DNS or anycast) sends users to the nearest healthy region.
- Plan **capacity**: when one region fails, the others must absorb its traffic.

## Trade-offs

- Cross-region round trips (60–200 ms) make synchronous writes slow; asynchronous replication risks losing recent writes on failover.
- Conflicts and data-residency rules add complexity.
- Running and testing several full stacks multiplies cost.

## Interview one-liners

- "Each user has a home region; their writes go there and replicate asynchronously elsewhere for reads and disaster recovery."
- "We run each region at most 60% so the others can absorb a failed region."

## Common follow-up questions

- What happens to writes in flight when a region fails?
- How do you route a user to the right region?
- How do you handle a user who travels?

## Further reading

- [AWS: Disaster recovery options in the cloud](https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html)
