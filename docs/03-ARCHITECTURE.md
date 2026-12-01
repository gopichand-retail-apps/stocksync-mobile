# StockFlow Stage A architecture

**Stage A · November 24, 2026. Local slice · November 26, 2026.** This guide is the canonical product, engineering and implementation handoff. It follows the [StockFlow V3 specification](../02_REACT_NATIVE_STOCKFLOW.md) and [Universal Application Agent Standard](../AGENTS.md).

1. [Approval decision](#1-approval-decision)
2. [Product requirements](#2-product-requirements)
3. [Verified source boundaries](#3-verified-source-boundaries)
4. [Architecture and decisions](#4-architecture-and-decisions)
5. [Permission and privacy model](#5-permission-and-privacy-model)
6. [Implementation backlog](#6-implementation-backlog)
7. [Risk, operations and handoff](#7-risk-operations-and-handoff)

## 1. Approval decision

The owner authorized **local lookup and offline observations** as the first implementation scope. The native app accepts a manually entered synthetic catalog and local count assignment, resolves manual and camera scans, and stores quantities, notes and the active count item in SQLite. Its scope is one local device operator and one location. The local data is a catalog and observation record. A later connected count starts from an authorized server assignment and baseline.

Approve the **StockSync path** separately if the first implementation must include expected receiving and shared stock. The recommended initial shared host is an isolated, explicitly authorized StockSync development instance with a fresh synthetic database. The first connected test has two authenticated sessions against this single host. Location-scoped staff identity, expected receiving lines, optimistic versions and replayable command receipts must exist before the mobile confirmation screen can post. Approval must name the repository or isolated source copy to change.

This is a complex inventory and state-consistency task. The recommended model is GPT‑6.2 Sol with high reasoning. Model settings were not changed. Release identity, signing, authenticated HTTPS, real business data and cross-app activation each remain owner decisions.

## 2. Product requirements

| User | Job | Observable completion |
| --- | --- | --- |
| Associate or receiver | Identify the right product and unit, record a blind count, receive against a line | An exact identified product, a saved observation, or a server-issued movement ID with posted and remaining units |
| Location supervisor | Assign work, resolve variance, authorize a ledger correction | A frozen revision is reviewed by a different actor and either returned for recount or posted once with audit evidence |
| Administrator | Establish access, location and product mappings | Staff can reach only granted locations. Opening inventory is recorded as a movement by a separately permitted actor |

Scope covers one location in the first journey, discrete units, manual/wedge/camera input, assigned counts, partial expected receiving, adjustments, reconciliation and visible recovery status. Weighted items, purchasing, pricing changes, transfers, sales, remote asset loading and paid scanning SDKs are outside the first operating design. Vendor intent support depends on a named, authorized device and a tested integration.

- **First local acceptance.** From an empty install add one synthetic product with a barcode beginning with zero. Look it up, record an explicit zero and a note, terminate the app, and recover the same assignment, observation, note and cursor. Verify an uncounted row remains distinct and a denied camera permission leaves manual lookup usable.
- **First connected acceptance.** Create advice for five each. Receive two, interrupt the response after commit, and replay the same key after restart and reauthentication. A second authorized session reads one receipt and movement, a balance increase of two and three outstanding. A changed request with the same key, excess receipt and wrong-location request leave stock unchanged.
- **Offline conflict acceptance.** Capture a blind count offline. Advance the version through another authorized operation. Reconnect and preserve the observation and its version. Require recount or explicit supervisor reconciliation, with one posting and full provenance.

See the [screen design](SCREEN-DESIGN-SPEC.md) and [requirement-level checks](REQUIREMENTS-TRACEABILITY.md).

## 3. Verified source boundaries

Inspection was read-only. The workspace and the new StockFlow directory have no parent Git repository. The StockSync and CommerceHub source roots are separate Git repositories with local edits. Git status was read with a temporary command-scoped safe-directory setting. Counts are from this inspection. Runtime behavior and remote ancestry were not reverified.

| Evidence root | Observed branch and HEAD | Working state |
| --- | --- | --- |
| [StockSync backend](../../../StockSync/stocksync-backend) | `feature/stk-01-stable-receipt-key` at `96fbeb0df134702088eb42a081bbe7eb3891c40a` | `origin` configured. 12 changed entries |
| [StockSync frontend](../../../StockSync/stocksync-frontend) | `feature/stk-01-stable-receipt-key` at `7e94a6b82a62c282e90d54a9aaff5434c9823f1e` | `origin` configured. 20 changed entries, including 3 untracked |
| [CommerceHub backend](../../../CommerceHub/commercehub-backend) | `feature/be02-order-events` at `7d65634bd800d339c5bed3623ec801eab7534eb6` | `origin` configured. 24 changed entries, including 12 untracked |

| Owner | Verified in source | Mobile consequence |
| --- | --- | --- |
| StockSync inventory | NestJS `InventoryController` uses an authenticated session. Mutations use CSRF and role guards. `InventoryStockService` writes transactional receipts, inventory changes and ledger entries. `DatabaseService` uses embedded PGlite and has a disk and a memory mode | Preserve existing web contracts. The current receipt DTO has location, SKU, quantity and optional note. The proposed receiving flow needs a durable document/line relationship and outstanding-quantity checks |
| StockSync count | `CycleCountSchema` includes balance version and integer count. `reconcileCount` can immediately update the balance and append a movement | Use separate observations, submit and review commands. A local draft save cannot call legacy reconciliation |
| StockSync identity | Session roles are associate, inventory manager and auditor. An associate is home-location scoped and broader roles have wider access. The development session store is process-local, seed data is synthetic and startup rejects production mode | Staff enrollment, revocation and per-business/location membership need their own approved design. A restarted test service may require sign-in before replay |
| CommerceHub catalog | Spring `ProductController` exposes product list/search and detail. `Product` has a UUID, slug, displayed price and a channel-local stock quantity. Checkout currently decrements its local stock | Future product/offer reads need explicit mapping and approval. CommerceHub’s displayed quantity cannot support location or receipt decisions |

[StockSync controller](../../../StockSync/stocksync-backend/src/inventory/inventory.controller.ts) · [Command schemas](../../../StockSync/stocksync-backend/src/inventory/inventory.schemas.ts) · [Stock transactions](../../../StockSync/stocksync-backend/src/inventory/inventory-stock.service.ts) · [Database adapter](../../../StockSync/stocksync-backend/src/database/database.service.ts) · [StockSync reconstruction handoff](../../../docs/handoffs/APP-03_STOCKSYNC_REBUILD.md) · [CommerceHub product controller](../../../CommerceHub/commercehub-backend/src/main/java/com/commercehub/catalog/ProductController.java) · [CommerceHub checkout](../../../CommerceHub/commercehub-backend/src/main/java/com/commercehub/order/CommerceService.java)

## 4. Architecture and decisions

```mermaid
flowchart LR
  App["React Native feature screens"] --> Domain["Typed catalog and count operations"]
  Input["Manual, wedge and camera input"] --> Domain
  Domain --> Device["Private SQLite snapshots and drafts"]
  Domain --> Journal["Durable command journal after connection approval"]
  Journal -. "Proposed, authenticated REST" .-> Sync["StockSync inventory module"]
  Sync --> Database["StockSync balances, receipts and audit"]
  Catalog["CommerceHub product and offer ownership"] -. "Future approved ID mapping" .-> Sync
```

| Decision | Proposed choice and trade-off |
| --- | --- |
| Native runtime | Expo SDK 58, React Native 0.88 / React 19.3, strict TypeScript, Hermes and Expo prebuild with local development clients. Choose pinned compatible patches after approval with Expo’s version check and a frozen npm lock. Bare RN is reserved for a verified capability CNG cannot support. [Expo compatibility](https://docs.expo.dev/versions/v58.0.0/) · [Local development builds](https://docs.expo.dev/develop/development-builds/introduction/) |
| App structure | `src/features` owns screens/hooks by workflow. `src/domain` owns barcode, unit and count rules. `src/data` owns SQLite, migrations, DTO validation and any later transport. `src/platform` owns permissions, focus, app lifecycle and secure storage. `src/navigation` owns typed native-stack routes and guards. `src/shared` owns design tokens and content. `tests` covers user and boundary behavior |
| State | React Navigation native stack and local form/focus state. SQLite owns local durable data. Add one scoped TanStack Query instance only when a server API is introduced. Obsolete reads are cancelled and results checked against the current scope. Re-fetch on foreground/reconnect |
| Storage and writer | Standalone SQLite stores observations. Connected StockSync owns all stock movements and balances. Preserve its NestJS module and existing web routes. Use one process and one PGlite writer for the authorized isolated host. Independent production DB connections require a separately approved PostgreSQL migration and tests. [PGlite connection model](https://pglite.dev/docs/) |
| Content | Bundle `public/stockflow.model.json` for authored UI and accessible text. The local build check validates schema, duplicate keys and locale/interpolation parity. The client selects the supported device language or English and bundles both dictionaries for offline use |
| Integration register | Shopfront product identity/offer → CommerceHub `/api/v1/products`, mapping pending. Barcode aliases, units, location/balance/ledger → StockSync `/api/v1`, new scopes and exact lookups pending. Expected receiving documents → local StockSync advice first, approved purchasing owner later. Published movement → proposed C-03, only after transactional producer and consumer deduplication are authorized |
ntin
Fabric renders native UI. TurboModules expose typed native capabilities. JSI is the interop layer and synchronous calls can still block interaction. Hermes runs JavaScript, Metro bundles it for development, and a distribution binary embeds that bundle. Use React Native Testing Library for semantics and a recorded native workflow for platform behavior. [React Native architecture](https://reactnative.dev/architecture/landing-page) · [React Native testing](https://reactnative.dev/docs/testing-overview)

### Implemented device flow

| Owner | Implementation |
| --- | --- |
| App and navigation | `src/App.tsx` opens private SQLite, shows setup or the native stack, and provides retry on startup failure |
| Catalog and lookup | `src/features/catalog.tsx` saves the product and barcode atomically and keeps the confirmed item visible during a refresh failure. `src/features/scan.tsx` resolves exact matches before offering 20-row name pages. `src/features/camera.tsx` handles permission, foreground state and one accepted scan per opening |
| Count work | `src/features/work.tsx` lists active drafts and pages archived and discarded history by ID. `src/features/count.tsx` saves quantities and notes, guards unsaved edits and distinguishes zero from an uncounted row. Review provides archive, restore and confirmed discard actions |
| Data | `src/data/schema.ts` owns the SQLite schema. `src/data/database.ts` serializes one connection's reads and transactions. `src/data/repository.ts` owns constraints, catalog matching and revision-checked count updates |
| Localization and theme | `src/shared/content.ts` selects English or Arabic from the device locale and formats counts. `tools/check-content.ts` validates both dictionaries. `src/shared/ui.tsx` owns semantic controls, touch sizes, safe areas and layout. System appearance selects the palette |

The installed preview uses manual item entry. CSV import, remote identity, receiving, adjustments, stock posting, mobile command replay and export are future work. The local capture schema contains no stock balance or receipt table.

SQLite schema v2 adds a status to every draft in one transaction. V1 drafts become active with their existing IDs, revisions, cursor and count lines. Only active drafts use the 100-slot limit. Archiving frees a slot and leaves a read-only draft. Restoring requires a free slot and resumes at the saved cursor. Confirmed discard keeps the observations in read-only history for the life of the local store and is terminal. See the [device contract](04-DATA-AND-API-CONTRACTS.md#local-repository).

[Data model, contracts and recovery](04-DATA-AND-API-CONTRACTS.md)

Catalog creation returns a product ID after SQLite commits. Observation and cursor saves return the committed revision, position and, for an observation, normalized quantity and note. The catalog and count screens apply this result immediately and request a separate read. If that read fails, the screen keeps its last known saved result and offers a read-only refresh. Editing the count shows **Unsaved changes** until the current input is saved. If the transaction completed its statements but the commit acknowledgment is lost, the repository checks the product ID and stored fields, or the assignment ID, expected revision, cursor and observation, after the transaction ends. When that check cannot run, **Check saved status** repeats only the identity read. Reopening the screen reads the current database.

Manual exact SKU or barcode matches take precedence. Camera matches continue to use the captured symbology or an unspecified alias. The name fallback uses normalized text and a case-insensitive SKU and product ID cursor. It fetches 21 rows to determine whether another 20-row page is available while rendering one page at a time. A new input or capture replaces the lookup and discards obsolete responses.

The local catalog holds up to 1,000 immutable product records. The Add Item form asks the operator to check SKU and barcode before saving. A full catalog explains that existing items can still be counted and that keeping the installation preserves count history. Count history resolves product names and SKUs from the original product records. If a synthetic entry is mistyped and the correct SKU and barcode are available, create a corrected entry under an unused identity and start a fresh draft. If either identity is occupied or the catalog is full, retain the installation and continue counting existing items. Use a separate clean synthetic test profile for further evaluation. Sustainable catalog correction, retirement and identity reuse require an owner decision and a migration that preserves historical labels. StockSync remains the sole writer for shared inventory.

### Android packaging

`app.config.ts` and `tools/with-android-store.cjs` generate the offline Android release variant from a clean Expo prebuild. The default development and bundled preview continue to use `com.localportfolio.stockflow.dev` and the debug variant. The offline store rehearsal uses a disposable package and a local test certificate. The release profile requires an owner-selected package, a versionCode above the previous allocation, ARM64, and an explicitly supplied signing configuration. Native Gradle checks the profile and identity against what Expo generated. The release build embeds the application and omits the Expo development launcher and its generated deep link.

The store and bundled preview share the blocked network, microphone, shared storage, alert overlay and vibration permissions. The shared privacy plugin disables automatic backup and device transfer and explicitly disallows cleartext for both offline profiles. Catalog and drafts use the same SQLite schema and lifecycle migration. Android associates installed data with package and signing identity, so the separate preview and rehearsal installations retain separate databases. An in-place store upgrade requires the same package and signing lineage with a higher versionCode. [Build and verification record](RELEASE-EVIDENCE.md#v7-offline-android-rehearsal)

The store profile removes the Android manifest entry that asks Google Play Services to preload Google Code Scanner. StockFlow uses Expo Camera's own camera view and the bundled ML Kit barcode model. The local privacy policy is available during setup and from Scan & look up. The Android text covers camera permission, local retention, and the diagnostics Google documents for the SDK. The public policy and Data safety declaration require owner review against the signed track build. [Code Scanner module installation](https://developers.google.com/ml-kit/vision/barcode-scanning/code-scanner) · [ML Kit data disclosure](https://developers.google.com/ml-kit/android-data-disclosure)

## 5. Permission and privacy model

This is the proposed **server** enforcement matrix for connected mode. Roles and scope come from current membership and resource ownership. The local-only slice has no staff permissions or shared endpoints.

| Action | Associate | Supervisor | Admin |
| --- | --- | --- | --- |
| Lookup, open assigned work | Granted location and permitted assignment | Managed location | Requires explicit stock-read grant |
| Save and submit count | Own active assignment revision | Own assignment if explicitly assigned | Requires explicit count grant |
| Create/assign advice or count | Denied | Managed location | Requires explicit setup grant |
| Post expected receipt | Granted open line, within allowance | Managed location plus receipt grant | Requires explicit receipt grant |
| Review count or correction | Denied | Managed location, eligible reviewer and different actor | Requires reviewed supervisor grant and different actor |
| Map aliases, enroll or revoke | Denied | Denied by default | Granted business and named locations |
| Read ledger or export | Own receipt reference if still in scope | Managed location with explicit export grant | Requires explicit ledger/export grant |

**Connected trust boundary.** Prefer an approved issuer using an external browser, auth code, PKCE S256, exact redirects, state and nonce as applicable. Validate issuer, audience, expiry and current membership server-side. An authorized isolated StockSync test may retain cookie/CSRF semantics with a reviewed native session adapter. Evaluate current login origin enforcement and cookie storage before use, rotate sessions, recheck permissions before replay and preserve the browser guards. For genuine independent multi-user operation, require an audited one-time owner bootstrap, password hashing, expiring revocable sessions, recovery and last-owner protection. [Native OAuth guidance](https://www.rfc-editor.org/rfc/rfc8252)

| Data | Destination and purpose | Trigger and control |
| --- | --- | --- |
| Camera frames | In-process scanner for local decoding | Explicit camera action. Stop on accepted scan, blur or background. No media storage or upload |
| Local catalog, observation and cursor | Private app directory for draft recovery | Save/import by operator. Synthetic phase uses ordinary SQLite and makes no database-encryption claim. Exclude backup and device transfer before sensitive use |
| Credentials and session material | OS-protected credential store and approved API | Only connected mode. Bound to environment and person, lock on background, clear on logout, expiry or revocation as appropriate |
| Commands and stock projections | Approved inventory API | Reauthorize on open and replay. Hold unresolved work for the originating operator, prevent other users from reading the cache, and confirm any authorized discard |
| Audit and exports | Inventory service and approved operator-selected file destination | Redacted service logs. Scoped, expiring export grants, no auto-share, include as-of and provenance. Neutralize CSV formula cells |

Before sensitive use, decide at-rest encryption and key recovery, verify the packaged backup and device-transfer exclusions, and test app lock and recents privacy. Shared-device handover must lock protected views and relinquish cached data. The receiving/queue design accounts for a revoked user with unresolved work by retaining only a sealed originating-user record under an approved recovery policy or applying an informed discard. Local camera frames, raw barcodes, credentials and request bodies stay out of telemetry. Software supply-chain checks, threat tests and real device checks are release gates.

## 6. Implementation backlog

| Phase | Proposed scope and owner | Gate |
| --- | --- | --- |
| A | Product/architecture decision, client contracts and device plan | Owner approves named first slice and data mode |
| B | Mobile only. Owner-entered/imported scoped catalog, exact lookup, permission fallback, one assigned local count and restart recovery | SF-01 and local SF-02/SF-05 checks. Android development-client walkthrough |
| C | Approved StockSync extension. Staff and location setup, versioned receiving lines, movement receipts and corrections | 5 → receive 2 → recover one movement and 3 outstanding after restart, verified from a second authorized session |
| D | Approved StockSync extension plus mobile. Count assignment/review and authorized outbox replay | Offline conflict and fresh reauthorization. Cross-location, duplicate key, wrong unit, oversubscription and self-approval tests |
| E | Native builds, device profiles and operational evidence | Owner signing/transport/release approval. Android and iOS evidence recorded independently |

Learning follows the build. First explain scan intent, barcode preservation and local transactions. Then trace one proposed receipt from confirmation through idempotency, movement and replay. Finally compare local and connected source ownership and demonstrate a count conflict. Evidence belongs to the actual code, device log and test after implementation. Portfolio notes describe a development project and use observed results only. Practice prompts include why a second client matters, why an explicit zero is distinct, and what a timeout leaves unknown.

## 7. Risk, operations and handoff

| Risk | Control and validation owner |
| --- | --- |
| A local observation is mistaken for posted stock | Mobile labels the saved observation, hides unavailable actions and displays server provenance only after an authoritative response. Product acceptance checks status copy |
| Duplicate receipt or oversubscription | Inventory owns atomic line, balance, movement, audit and key writes. Verify replay and overlapping commands after restart |
| Legacy writer bypasses a new mobile invariant | Preserve old routes and existing stock constraints. Use isolated data for the first receiving test and require an approved cross-channel writer policy before rollout |
| Shift handover or revoked session leaks scoped data | Lock/purge or retain a sealed unresolved draft by policy. Shared-device tests and explicit retention approval gate use |
| Privileged local API or oversized import | Loopback only, bounded body/import, exact scope and origin checks, admission before expensive work. Fail closed on incompatible migration or unsafe target |
| Shared services or budget are uncertain | Work offline or block dependent operations. [Cost and isolation](INFRASTRUCTURE-AND-COST.md) |
| Hardware or signing unavailable | Keep individual compatibility and evidence rows open. [Device matrix](DEVICE-COMPATIBILITY.md) · [Release gates](RELEASE-EVIDENCE.md) |

For an authorized single-host service, the local inventory operator owns readiness, recovery and retention review. Proposed starting signals are repeated commit failures, a pending operation older than one shift and low disk headroom. Final thresholds and retention require synthetic workload measurements and owner agreement. Publish sanitized request identity, result, duration and age. Stop intake if the effective DB target, migration or durability check fails. Resolve ambiguous operations by the original key. Restore a protected backup into a separate target, verify scope, balances, movement reconciliation and expired sessions, then reopen writes.

**Implementation handoff.** Keep the local preview independent. The next approval decision is the authorized StockSync source and isolation plan if shared receiving is prioritized. Repo synchronization applies when a named existing repository is authorized for changes. [Verification record](RELEASE-EVIDENCE.md)
