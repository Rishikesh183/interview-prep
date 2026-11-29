---
title: "DNS and proxies"
tags: ["networking", "fundamentals"]
components: ["dns", "load_balancer", "waf"]
related: ["load-balancing", "cdn", "multi-region"]
---

## What it is

DNS turns a name like `shop.example` into the addresses of the machines that serve it, and proxies sit between clients and servers to route, protect and speed up traffic on the way.

## When to use it

Every web system relies on DNS. Add a reverse proxy (or load balancer, API gateway, WAF) in front of your servers as soon as you have more than one, need TLS termination, or want to hide and protect the origin.

## How it works

- A resolver asks the root, then the top-level domain, then the domain's authoritative servers, and caches the answer for its **TTL**.
- **A/AAAA** records map names to addresses; **CNAME** aliases one name to another. Low TTLs allow fast changes; high TTLs mean fewer lookups.
- DNS can steer traffic: **weighted** records split it, **latency/geo** routing picks the nearest region, health checks drop dead endpoints.
- A **forward proxy** acts for clients (corporate egress); a **reverse proxy** acts for servers: TLS termination, routing, compression, caching, request limits.
- A **WAF** filters malicious requests (injection, bots) before they reach the app.

## Trade-offs

- DNS changes are slow to spread because resolvers and clients cache answers, sometimes longer than the TTL.
- Every proxy is another hop and another thing that can fail, so it needs redundancy.
- DNS-based failover is coarse; load balancers react in seconds, DNS in minutes.

## Interview one-liners

- "DNS uses latency-based routing to the nearest region, with a 60 second TTL so failover is quick."
- "Nginx in front terminates TLS and routes /api to the app pool; the origin isn't exposed directly."

## Common follow-up questions

- What happens between typing a URL and the first byte arriving?
- How long does a DNS change take to reach everyone, and why?
- Where would you terminate TLS?

## Further reading

- [Cloudflare Learning: What is DNS?](https://www.cloudflare.com/learning/dns/what-is-dns/)
- [MDN: Proxy servers and tunneling](https://developer.mozilla.org/en-US/docs/Web/HTTP/Proxy_servers_and_tunneling)
