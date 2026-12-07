# StockFlow requirements and acceptance

| ID | Proposed feature test and expected result | Planned evidence | Status |
| --- | --- | --- | --- |
| SF-01 | Create scoped product with leading-zero barcode. Manual lookup, camera and supported wedge reach the same product. Unknown/ambiguous scans require re-entry/selection and produce no write. Camera denial leaves manual lookup usable | Catalog and alias tests plus emulator workflow. Physical camera and wedge evidence pending | Manual lookup, unknown/ambiguous logic, camera denial fallback and synthetic camera decode tested |
| SF-02 | Record zero, note and cursor. At 100 active drafts, migrate v1, archive one, create another and restart. An untouched line stays uncounted. Restore an archived draft when space allows and require confirmation to discard. Connected submit freezes the revision. A separate supervisor resolves conflict and posts at most one delta | Real SQLite v1 upgrade, migration rollback and restart tests, plus Android upgrade and force-stop witness. API roles and two-client flow pending | See [draft lifecycle evidence](RELEASE-EVIDENCE.md#november-28-draft-lifecycle-and-field-checks). Shared workflow needs StockSync approval |
| SF-03 | Open expected advice for five, receive two, interrupt commit response, restart host and reauthenticate. Same key returns one receipt, one movement and three outstanding. Changed payload, excess, wrong unit and wrong location cause zero stock effects | Discardable on-disk StockSync DB, request fault injection at response boundary, SQL reconciliation and second authorized client | Needs StockSync approval |
| SF-04 | Reason required. Deny self-approval and wrong location. Concurrent corrections preserve reserved floor, create no duplicate reversal and attach actor, source movement and version | Real isolated engine constraints, overlapping commands, audited correction history | Needs StockSync approval |
| SF-05 | Preserve local catalog and draft across restart and continue lookup offline. Connected queue holds original scope/key across process death, refuses denied replay and flags stale baseline. Show committed state only from durable evidence | SQLite tests and app restart with radios disabled. Server key replay and reconciliation pending | Offline lookup and draft tested. Shared workflow needs StockSync approval |

Coverage targets for changed testable code are at least 90% each for lines, statements, functions and branches, and at least 95% each for critical authorization, inventory and transitions where supported. Measure at least 90% changed-code coverage where meaningful. Report the tool, exclusions and missed metrics independently. Check dependency/runtime security, secret-scan controls, permission boundaries, DB upgrade/restore and app/package permissions before release.

For a single PGlite instance test deliberately overlapping HTTP requests from separate authenticated sessions. Record its single database connection model. If approved for shared PostgreSQL, model concurrency with separate real engine connections, including line/balance and idempotency contention. One synthetic E2E sequence should trace UI → service → durable record → cold restart → second authorized read.

| Cross-cutting checks | Expected evidence |
| --- | --- |
| Platform | [Device matrix](DEVICE-COMPATIBILITY.md) and [release gates](RELEASE-EVIDENCE.md) with named artifact, device, OS, exact steps and outcomes |
| Security | Role/resource denial across reads/writes/exports, bounds, revocation, scoped cache, blocked egress and zero side effects from refusal |
| Recovery | Full device/host restart, concurrent work, timeout/ambiguous response, disk failure, queue saturation, restoration and version conflict |
| Accessibility | Both themes, 200% text, compact and wide layouts, software and hardware keyboard, reduced motion, TalkBack and VoiceOver |
| Performance | 100 deliberate scans with no unintended duplicates and measured p95 local feedback against proposed 200 ms budget |
| Cost | [Cost register](INFRASTRUCTURE-AND-COST.md), actual config/telemetry audit and clear disabled paths for unverified remote resources |

Stage A inspection and proposed tests are recorded separately in [release evidence](RELEASE-EVIDENCE.md).
