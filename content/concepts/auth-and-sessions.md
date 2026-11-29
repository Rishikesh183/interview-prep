---
title: "Authentication and sessions"
tags: ["security", "apis"]
components: ["auth_service", "api_gateway"]
related: ["api-design-rest-grpc", "rate-limiting-algorithms", "idempotency"]
---

## What it is

Authentication proves who a user is; authorization decides what they may do. After sign-in, a session cookie or a signed token carries that identity on every request.

## When to use it

Any system with accounts. Decide early between server-side sessions and stateless tokens, where tokens are checked, and how a user is signed out everywhere.

## How it works

- Passwords are stored only as slow, salted hashes (bcrypt, scrypt, Argon2), never in plain text or with fast hashes.
- **Server-side sessions**: a random session id in an HttpOnly, Secure cookie points to session data in a store such as Redis. Easy to revoke.
- **Tokens (JWT)**: a signed token holds the user id and claims; any service can verify it without a lookup. Keep **access tokens short-lived** and renew them with a **refresh token** that can be revoked.
- **OAuth 2.0 / OpenID Connect** let users sign in with another provider and let apps get scoped access.
- **Authorization** checks happen on the server for every request: roles, ownership ("is this your order?"), or policies.

## Trade-offs

- Stateless tokens scale easily but are hard to revoke before they expire; sessions are easy to revoke but need a shared store.
- Tokens in localStorage are exposed to XSS; HttpOnly cookies need CSRF protection.
- Checking permissions only in the UI or the gateway, and not on each resource, leaks data.

## Interview one-liners

- "Access tokens live 15 minutes; refresh tokens are stored server-side so we can revoke them."
- "Every read checks ownership on the server; the order id alone is never enough."

## Common follow-up questions

- How do you sign a user out of every device?
- Where are tokens verified, and what happens if the auth service is down?
- How do you stop credential stuffing?

## Further reading

- [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- [OAuth 2.0 overview](https://oauth.net/2/)
