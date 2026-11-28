# Submission and storage policy

Practice, deterministic checks, and draft autosave work without an account. Submission requires a signed-in user and a Supabase-verified session. Loading auth state and deployments without account configuration cannot submit. Verification failures leave the draft editable; sign-in returns to the same problem/attempt.

Viewing reference solutions also requires sign-in, including “Unlock anyway,” direct solution links and problems that were already unlocked or submitted on this device. Local peek/history flags never override authentication. Both views hide references immediately on sign-out. Early unlock verifies identity before applying the existing zero-point penalty; account/attempt changes during verification cannot unlock a different draft. The dedicated-page peek marker and draft penalty are written atomically and rolled back if identity changes during the write. The server enforces the lock too: `/api/problems/[id]/solutions` returns content only when the account has a recorded submission (`progress`) or a recorded “Unlock anyway” (`solution_unlocks`, written through `POST /api/problems/[id]/unlock`). An unlock recorded before the first submission zeroes that submission on the server, on every device.

Public practice/solution page payloads omit reference approaches, graphs, walkthroughs and the hidden reference requirement lists. Authenticated content is fetched from `/api/problems/[id]/solutions`, which checks the session with Supabase and sends a private, no-store response. The client rejects responses for a different user or question and discards requests made obsolete by sign-out/navigation. Practice prompts, hints and deterministic design checks remain available without an account. No new cloud history records or database tables are needed for this gate.

The submission action checks identity again after asynchronous work and refuses to lock a different attempt opened during verification. The UI also prevents duplicate submission clicks. Best progress is recorded after a successful submit. Points are computed on the server: `POST /api/submissions` re-runs the tests on the submitted design and records the result; the browser only previews points and cannot write `progress`.

| Data                                    | Browser              | Supabase                                          |
| --------------------------------------- | -------------------- | ------------------------------------------------- |
| Latest editable HLD per question        | IndexedDB via Dexie  | One compact account-scoped design_drafts snapshot |
| Full attempt history and older versions | IndexedDB via Dexie  | Never uploaded or downloaded by history sync      |
| Best result per problem                 | IndexedDB            | Compact best-progress row                         |
| Explicitly saved My solutions           | IndexedDB            | Saved graph/API/entity snapshot                   |
| Problems, walkthroughs, Learn cards     | Static content files | No database rows                                  |

History belongs to the browser/device. Clearing site data removes it; export designs that need a separate backup. The sync worker watches current design snapshots, progress and explicitly saved solutions. Full history and timer-only changes do not generate cloud history writes. Legacy local attempt IDs and history links remain stable. See [cloud drafts and conflict handling](CLOUD-DRAFTS-AND-CANVAS.md).

A progress row on the server proves a previous submission even on a fresh device without history. Both solution gates and early-peek scoring use that fact. Progress is only pulled by sync; the server writes it when it scores a submission.

Legacy cloud attempt rows/tables are retained for compatibility; this change stops using them rather than issuing a destructive cleanup. Existing AI review cache and budget storage are separate from history synchronization.
