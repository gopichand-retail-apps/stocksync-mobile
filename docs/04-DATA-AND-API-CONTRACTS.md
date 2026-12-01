# StockFlow data and API contracts

The **connected API and canonical records are proposed**. The [architecture](03-ARCHITECTURE.md) identifies existing routes and the approval boundary.

## Local repository

The local repository implements workspace creation, item entry, lookup and count capture. Manual entry uses a name, case-insensitive SKU, exact barcode and explicit or unspecified format. When exact SKU/barcode search misses, the repository searches normalized item names and returns up to 20 results and an optional continuation keyed by case-insensitive SKU and product ID. SQLite stores assignment order and preserves blank observations as NULL. There is one local workspace and location and one barcode per item. CSV, directory roles and local export remain proposed.

| Device draft operation | SQLite behavior |
| --- | --- |
| Initialize | Run v1 schema creation on a fresh store and apply the additive v2 migration. On an existing v1 store, add the status column with default `active`, the status/ID index and `user_version = 2` in one transaction. Keep existing assignment IDs, revisions, cursors and count lines. Reject unsupported schema versions |
| Create or restore | Reject the transaction if it would leave more than 100 active drafts. Restoring preserves the cursor and observations |
| Archive or discard | Update only the status and revision. Discard requires explicit confirmation in the UI and keeps a terminal, read-only history entry |
| Save observation or cursor | Require current revision and active status. Update the resume position and any observation together. Return the committed revision and position plus normalized quantity and note for an observation. A quantity of 0 is counted, and NULL is untouched |
| Read | List active drafts or page archived/discarded drafts by descending ID. Review shows the saved quantities and notes for any status |

| Operation | Input and result |
| --- | --- |
| `createLocalWorkspace` | Workspace and location names → durable local workspace and location IDs. Refuse an accidental duplicate setup |
| `previewCatalogImport` | Versioned UTF-8 CSV or manual fields. Returns normalized proposed rows, visible line errors and duplicates. Stream bytes before buffering. Proposed limits are 1 MiB, 1,000 rows and 128 UTF-8 bytes per barcode |
| `commitCatalogImport` | Reviewed preview ID, source hash and catalog revision. One transaction stores product, SKU and aliases. Any error or stale revision leaves the prior catalog intact |
| `lookup` | Manual text or barcode with camera symbology. Exact choices take precedence. The name fallback returns a page and an optional continuation for the same query. Results describe device catalog items |
| `createLocalAssignment` | Scope and selected SKU/bin pairs → stable assignment and line IDs. Each line starts uncounted, with no authoritative balance baseline |
| `saveObservation` | Assignment ID, line ID, local revision, integer each including zero, and optional note (180 characters). One transaction updates quantity, note, revision and resume cursor |
| `restoreAssignment` | Explicit assignment and scope. Returns saved cursor, revision, and all lines including uncounted rows |

SQLite keys include environment and local workspace/location. In connected mode also partition by business and authenticated subject. Enable foreign keys. Keep the unique line key `(assignment, SKU, bin)`, with an explicit default bin. `NULL` count denotes uncounted. Store scan value and symbology separately. Manual and keystroke metadata may have unknown symbology. Consume the configured terminal CR, LF or CRLF once and retain the remaining string exactly. Exact SKU/barcode matching precedes any broader search. Unknown symbology may produce multiple candidates, which require deliberate selection.

## Canonical records

```mermaid
erDiagram
  BUSINESS ||--o{ LOCATION : owns
  BUSINESS ||--o{ MEMBERSHIP : grants
  LOCATION ||--o{ MEMBERSHIP : scopes
  PRODUCT ||--o{ SKU : identifies
  SKU ||--o{ BARCODE_ALIAS : resolves
  LOCATION ||--o{ INVENTORY_BALANCE : holds
  SKU ||--o{ INVENTORY_BALANCE : balances
  LOCATION ||--o{ RECEIVING_DOCUMENT : scopes
  RECEIVING_DOCUMENT ||--|{ RECEIVING_LINE : contains
  SKU ||--o{ RECEIVING_LINE : expects
  RECEIVING_LINE ||--o{ RECEIPT : records
  RECEIPT ||--|| INVENTORY_MOVEMENT : posts
  LOCATION ||--o{ COUNT_SESSION : scopes
  COUNT_SESSION ||--|{ COUNT_LINE : contains
  SKU ||--o{ COUNT_LINE : observes
  INVENTORY_BALANCE ||--o{ INVENTORY_MOVEMENT : journals
```

Use opaque IDs and explicit `(businessId, source, externalId)` for external mappings. Scope composite keys and foreign keys through business and location. Expected lines carry quantity, posted quantity, unit and version. On-hand, reserved and balance version stay in StockSync. `availableEach = onHandEach - reservedEach` comes from the authoritative projection. Journal IDs are immutable. Count lines carry assignment revision, baseline version, observation window, each quantity and actor provenance. Zero variance records an approval audit without adding a fictitious zero-delta movement. Store UTC instants. For physical counts, intervals must be attributable to an accepted baseline window and evidence from intervening movements.

## Connected contract proposal

The proposed command owner is StockSync. Its existing cycle-count command can reconcile inventory immediately. The proposed observation and submit commands preserve drafts without a stock effect, and a separate StockSync review command decides whether to post. A connected pilot requires owner approval of these versioned interfaces and a migration in StockSync before mobile dispatch can be enabled.

Routes below are relative to `/api/v1`. Resource IDs are bounded opaque values. Reads require current membership and resource scope. List reads cap at 50 records per page initially and bind cursors to actor, scope and filter. Writes require an authenticated session/access grant and a stable UUIDv7 `Idempotency-Key`. Cookie clients also send `X-CSRF-Token` and use the owner-approved origin contract. Reject unknown fields. Units in this slice are `each`. Quantities are integers, proposed maximum 100,000 per operation, with higher totals bounded by storage and domain checks.

| Method and path | Minimum request → result | Authorization |
| --- | --- | --- |
| `GET /workspaces` | None → approved businesses, locations and capabilities | Current actor |
| `GET /locations/{locationId}/catalog/lookup` | Query mode, value, optional symbology and cursor → source IDs, exact candidates, unit, as-of and authorized stock projection | Location reader. Omit balances during blind count work |
| `GET /locations/{locationId}/receiving-documents` | Cursor/filter → authorized advice summaries | Location receiver |
| `GET /receiving-documents/{docId}` | None → versioned document and bounded line projection | Location receiver |
| `POST /locations/{locationId}/receiving-documents` | Supplier reference, expected date and mapped lines with expected each → document ID and version | Eligible supervisor |
| `POST /receiving-documents/{docId}/lines/{lineId}/receipts` | `{quantityEach,unit,expectedLineVersion,expectedBalanceVersion}` → `{receiptId,movementId,postedEach,remainingEach,lineVersion,balanceVersion,committedAt}` | Eligible receiver at document location |
| `POST /locations/{locationId}/count-sessions` | Assignee, permitted items/bins, blind policy → assignment ID and revision | Eligible supervisor |
| `GET /count-sessions/{id}` | None → scoped revision, assignment and count progress | Assignee or supervisor. Blind projection hides expected quantities through every assignment read and denies balance/ledger routes to a blind-only actor |
| `POST /count-sessions/{id}/observations` | `{expectedRevision, observations[]}` → accepted observation revision without stock effects | Active assignee |
| `POST /count-sessions/{id}/submit` | `{expectedRevision}` → frozen revision, review state | Active assignee |
| `POST /count-sessions/{id}/review` | `{expectedRevision,decision,reason,observedBalanceVersions[]}` → review outcome, committed versions and movement IDs if applicable | Eligible supervisor other than the submitting actor |
| `POST /locations/{locationId}/adjustment-requests` | SKU, signed nonzero delta, reason, expected balance version and optional source movement → adjustment request ID and revision | Eligible requester |
| `POST /adjustment-requests/{id}/review` | Expected request and balance versions, decision and reason → outcome and movement if posted | Eligible independent reviewer at location |
| `GET /locations/{locationId}/movements` | Cursor ordered by posted time and ID → scoped ledger entries | Ledger grant |
| `GET /locations/{locationId}/operation-receipts/{key}` | None → authenticated caller’s known result, pending or unknown | Originating actor with current scope and resource access |

Use stable errors with `{code,message,requestId,details?}` following the StockSync envelope. Proposed codes include `UNIT_UNSUPPORTED` (400), `AUTH_REQUIRED` (401), `APPROVAL_FORBIDDEN` (403), `RESOURCE_NOT_FOUND` (404), `BASELINE_CHANGED`, `RECEIPT_EXCEEDS_REMAINING`, `IDEMPOTENCY_CONFLICT` (409), and `RETRY_LATER` (429/503 with Retry-After as appropriate). A durable review exception for an unexpected or excess receipt contains only the needed scoped evidence and has no stock effect. A repeated exception request is deduplicated. Do not expose another actor’s command or raw server details in UI.

## Receipt, review and retry

```mermaid
sequenceDiagram
  participant A as Receiving handset
  participant S as StockSync API
  participant D as StockSync database
  participant B as Second authorized client
  A->>A: Save stable key and confirmed payload
  A->>S: Submit expected-line receipt
  S->>S: Recheck actor, location and line access
  S->>D: Atomically commit receipt, balance, movement, audit and key
  D-->>S: Durable result
  Note over A,S: First response interrupted
  A->>S: Reauthenticate and replay original key and payload
  S->>D: Reauthorize and read stored command result
  S-->>A: Return original receipt and movement ID
  B->>S: Fetch receipt line and current stock
  S-->>B: Return two posted and three outstanding
```

In one inventory transaction, reserve the scope/key through a unique record and compare a deterministic versioned payload fingerprint. Acquire document-line then balance locks in consistent order, or apply equivalent guarded updates on the actual engine. Recheck open state, versions, unit, remaining and `0 <= reserved <= onHand`. A committed replay returns the original receipt, even if current versions advanced, after authorization and fingerprint checks. Re-read current projections afterward. Roll back the line, balance, ledger, receipt, audit and key together on failure. Use a compensating ledger movement for receipt correction. Give reversal a unique source movement reference and reject partial or repeated reversal until a partial-correction policy is approved. Publish C-03 through a transactional outbox only if an integrated consumer is approved.

Pilot acceptance uses an expected quantity of five and an interrupted response for a receipt of two. After reauthentication, the same key must return the original receipt and movement IDs with three outstanding. In the count pilot, first and second counter identities submit separate blind observations. A third, authorized supervisor compares them and the current baseline, records a reason, and commits at most one variance movement.

Submit freezes one count revision without changing balances. Review checks permissions, immutable observations and current balance versions. Changed baseline means recount or documented reconciliation against movement evidence, with refreshed checks at approval time. Changes during review require another explicit decision. A single transaction posts the approved delta, marks the revision reviewed and records actor/time/reason. Reserve floors apply. Relative adjustments must also match the expected version.

Proposed handset states are **Saved on device → Pending → Sending → Confirmed**, plus **Check outcome**, **Needs review** and **Denied**. Persist the scope, key, operation/version, canonical payload, attempts, next retry and terminal reason before first dispatch. Allow one in-flight command per entity, bounded global concurrency, and 100 queued items per scope as an initial limit. A timeout after dispatch moves to Check outcome. On foreground/reconnect, reauthorize and query receipt or retry the same frozen payload, with jittered backoff up to five automatic attempts. Keep pending items on manual review after that.

Propose a seven-day window for admitting a key's first dispatch and 30 days of receipt status/replay after admission. The server uses the immutable key timestamp and a bounded clock-skew allowance when admitting unseen keys. Once replay data is pruned, that key is beyond the admission window and can only enter manual reconciliation. Verify this with clock-skew, expiration and pruning tests. Final limits require approval. Purge terminal entries by policy after reconciliation and protect unresolved entries when switching users or sites.

## Migration and recovery

Add handset tables using transactional migrations. Check schema compatibility before writes, verify upgrades from previous APK data, reject newer unsupported schema and surface recoverable failure. Test process death between draft and cursor changes. Keep user-entered data during app upgrades. For the connected pilot, add versioned migrations through the StockSync runner and build an upgrade path from a disposable baseline. Preserve old routes, check writer coexistence and rehearse a cold backup restore before enabled shared writes. Roll back the app or disable new commands while leaving committed movements intact. Apply forward repair or restore to an isolated target for validation. Use compensating movements with audit after reopening, never rewrite ledger history. Compare empty install, pre-change synthetic DB, failed migration, retry and restored balances.
