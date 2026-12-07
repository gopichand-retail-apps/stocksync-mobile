# StockFlow architecture

A shelf count starts with item identity. A counter checks a label in Scan, selects catalog items in Work, and records a quantity and optional note for each observed item. The SQLite transaction saves the draft revision and position with the observation. The same device can reopen the assignment, recover that position, and compare observed zero with untouched work. Archive and discard retain the record.

A supervisor could affect shared stock only after StockSync issues a scoped assignment with a frozen baseline, identifies a different authorized reviewer, and returns the one authorized posting receipt. Until then the operator can review local evidence. A count row holds the quantity physically observed. A shared on-hand figure belongs to the movement ledger and has a site, units, revision and source timestamp.

1. [Count lifecycle](#1-count-lifecycle)
2. [Product requirements](#2-product-requirements)
3. [Verified source boundaries](#3-verified-source-boundaries)
4. [Architecture and decisions](#4-architecture-and-decisions)
5. [Permission and privacy model](#5-permission-and-privacy-model)
6. [Implementation backlog](#6-implementation-backlog)
7. [Risk, operations and handoff](#7-risk-operations-and-handoff)
8. [Connected profile and producer gates](#connected-profile-and-producer-gates)

## 1. Count lifecycle

### Routes and entry points

[App composition](../src/App.tsx) loads the device workspace and presents [Setup](../src/features/setup.tsx) on an empty installation. The native stack registers [Scan, Camera, Catalog, Work and Count](../src/navigation.ts). Work uses three status buttons within one screen. Catalog form, privacy disclosure and Count review are views within a screen. Android hardware back and the native header return through the same stack. A discard dialog confirms leaving unsaved count input or abandoning a saved draft. The OS owns the camera permission dialog. The connected package uses a sign-in entry and the exact auth callback with no access to the offline installation.

| Actor and prerequisite | Route, action and storage operation | Visible result and recovery | Check |
| --- | --- | --- | --- |
| Device operator, empty install | Setup → Create locally. Validate workspace and location and insert the singleton SQLite row. Privacy policy expands in Setup and Scan | Cancel privacy disclosure and continue the form. Invalid fields retain input. Startup failure offers Retry | [Setup UI](../tests/setup.ui.tsx), [empty SQLite](../tests/repository.test.ts) |
| Device operator, workspace exists | Scan → Catalog, or no match → Catalog, or empty Work → Catalog. Add item validates code, SKU, name and format. Product and alias insert as one write | Cancel closes form. Duplicates or cap keep existing catalog and give recovery guidance. Read failure retains confirmed item and refreshes separately | [Catalog screen](../src/features/catalog.tsx), [durable saves UI](../tests/durable-saves.ui.tsx), [capacity and history](../tests/repository.test.ts) |
| Counter, local catalog | Scan input → Look up or keyboard submit. Exact string barcode and SKU precede supporting name search with Next/Previous | Unknown offers Catalog. Ambiguous returns choices. A failed page keeps previous results. An updated query or camera result invalidates late responses. Keyboard wedges that type text and send Enter share the manual path | [Scan screen](../src/features/scan.tsx), [lookup tests](../tests/durable-saves.ui.tsx) |
| Counter, camera chosen | Scan → Camera. Request permission only here. Camera emits value and symbology back to Scan and uses the same local lookup owner | Deny or timeout → Enter code manually. Background, blur or first accepted frame ends scanning. Unknown codes leave the catalog untouched | [Camera screen](../src/features/camera.tsx), [Android witness](../tools/android-witness.py) |
| Counter, catalog populated and active slot available | Work → Active drafts → New count → select items → Start count. Inserts assignment and unique positional lines in SQLite | Empty catalog links to Catalog. Cancel exits selection. No selected items or full active cap refuses a creation | [Work screen](../src/features/work.tsx), [transaction and cap tests](../tests/repository.test.ts) |
| Counter, active draft | Work → Resume count → enter each quantity and note → Save observation. Next/Previous persists the cursor on its own revision | Blank remains uncounted. Save displays the acknowledged zero and note even if readback fails. Refresh count is read-only. Leaving dirty input prompts before discarding unsaved edits | [Count screen](../src/features/count.tsx), [read failure UI](../tests/durable-saves.ui.tsx), [reopen SQLite](../tests/repository.test.ts) |
| Counter, saved draft | Work → Resume count or Review draft. Persisted assignment ID, cursor and lines load on focus and relaunch | An interrupted write leaves the prior committed state or the confirmed next revision. Review shows note, quantity and uncounted siblings. Disconnected operation uses the same path | [Repository](../src/data/repository.ts), [Android witness](../tools/android-witness.py) |
| Counter, active or archived draft | Review draft → Archive, Restore, Discard or Back to work. Confirm discard with the native dialog. Work → Archived or Discarded drafts → View draft, with older/newest paging | Archive frees an active slot. Restore at capacity refuses. Discard keeps immutable history. Check saved status confirms the exact lifecycle transition after uncertain acknowledgment | [Status transition and migration tests](../tests/repository.test.ts), [review UI](../tests/durable-saves.ui.tsx) |
| Pre-enrolled staff, separate connected package | Sign-in → configured system-browser provider → exact app callback → issuer PKCE exchange. SecureStore persists only the rotating refresh token | Cancellation returns to provider choices. Revoked or expired refresh prompts for sign-in. Offline failure offers retry or local sign-out. Stock workspace stays gated | [Native sign-in](../src/connected/identity-screen.tsx), [identity tests](../tests/connected.test.ts) |
| Supervisor or administrator, producer grant required | Assignment, variance review, receiving, approvals, adjustment, receipt replay and authoritative export require StockSync | These are absent from the installed offline navigation. Offline review is a local draft view available to the device operator | [Role matrix](#5-permission-and-privacy-model), [producer acceptance](#connected-profile-and-producer-gates) |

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

The reviewed StockSync backend is commit `b3312d4edb819c597be5a355ac0fc9aaf091e797` on `feature/stk-01-stable-receipt-key`. Its OpenAPI 1.0.0 advertises a synthetic loopback `/api/v1` profile. StockFlow depends on the documented transport boundary for any future shared access. [Published OpenAPI](../../../StockSync/stocksync-backend/docs/openapi.yaml)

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
  Input["Manual entry or camera"] --> Offline["StockFlow offline screens"]
  Offline --> Domain["Catalog and count rules"]
  Domain --> Device["Private SQLite catalog and draft history"]
  SignIn["Separate connected package"] --> Issuer["Approved Supabase Auth issuer"]
  SignIn --> Secure["OS-protected refresh token"]
  SignIn -. "Gated until scope verification" .-> Sync["StockSync HTTPS API"]
  Sync -. "Proposed production driver" .-> Database["StockSync PostgreSQL movements, receipts and grants"]
```

| Decision | Proposed choice and trade-off |
| --- | --- |
| Native runtime | Expo SDK 58, React Native 0.88 / React 19.3, strict TypeScript, Hermes and Expo prebuild with local development clients. Choose pinned compatible patches after approval with Expo’s version check and a frozen npm lock. Bare RN is reserved for a verified capability CNG cannot support. [Expo compatibility](https://docs.expo.dev/versions/v58.0.0/) · [Local development builds](https://docs.expo.dev/develop/development-builds/introduction/) |
| App structure | `src/features` owns screens/hooks by workflow. `src/domain` owns barcode, unit and count rules. `src/data` owns SQLite, migrations, and local queries. The camera feature owns permission and focus. `src/connected` owns browser sign-in, secure refresh, and consumer-side StockSync decoding. `src/navigation` owns typed native-stack routes and guards. `src/shared` owns design tokens and content. `tests` covers user and boundary behavior |
| State | React Navigation native stack and local form/focus state. SQLite owns local durable data. Add one scoped TanStack Query instance only when a server API is introduced. Obsolete reads are cancelled and results checked against the current scope. Re-fetch on foreground/reconnect |
| Storage and writer | Standalone SQLite stores observations. Connected StockSync owns all stock movements and balances. Preserve its NestJS module and existing web routes. Use one process and one PGlite writer for the authorized isolated host. Independent production DB connections require a separately approved PostgreSQL migration and tests. [PGlite connection model](https://pglite.dev/docs/) |
| Content | Bundle `public/stockflow.model.json` for authored UI and accessible text. The local build check validates schema, duplicate keys and locale/interpolation parity. The client selects the supported device language or English and bundles both dictionaries for offline use |
| Integration register | Shopfront product identity/offer → CommerceHub `/api/v1/products`, mapping pending. Barcode aliases, units, location/balance/ledger → StockSync `/api/v1`, new scopes and exact lookups pending. Expected receiving documents → local StockSync advice first, approved purchasing owner later. Published movement → proposed C-03, only after transactional producer and consumer deduplication are authorized |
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

### Observation write

```mermaid
sequenceDiagram
  actor Operator
  participant Count as Count editor
  participant Repo as StockFlow repository
  participant DB as Private SQLite
  Operator->>Count: Save quantity 0 and note for current item
  Count->>Repo: Save assignment ID, expected revision and position
  Repo->>DB: Update revision, cursor, quantity and note in one transaction
  DB-->>Repo: Commit or uncertain acknowledgment
  opt Uncertain acknowledgment
    Repo->>DB: Read original ID, new revision, cursor and line
    DB-->>Repo: Matches, differs or read unavailable
  end
  Repo-->>Count: Confirmed save or Check saved status
  Count->>Repo: Refresh the count from storage
  Note over Count,Repo: A failed refresh retains a confirmed save
```

### Recovery and read

```mermaid
sequenceDiagram
  actor Operator
  participant Work
  participant Count
  participant DB as Reopened SQLite
  Operator->>Work: Open Work after relaunch
  Work->>DB: Read active summaries by status and ID
  DB-->>Work: Same assignment, one of two counted
  Operator->>Count: Resume using the stored assignment ID
  Count->>DB: Read assignment, cursor and joined product labels
  DB-->>Count: Saved zero and note, uncounted row, cursor
  Operator->>Count: Open Review draft
  Count-->>Operator: 0 each and Empty shelf, then Uncounted
```

### Code walkthrough

Follow the quantity field in [CountEditor](../src/features/count.tsx) into `parseQuantity` in the [domain](../src/domain/inventory.ts). Blank form text fails validation. A deliberate zero becomes integer `0`. The [repository](../src/data/repository.ts) compares the assignment revision, writes its cursor and line through [SerialDatabase](../src/data/database.ts), and returns the new revision. `count(quantity)` in the Work query includes zero and excludes SQL `NULL`. Review resolves labels through the immutable product foreign key. Archive increments the same revision and changes status without replacing the assignment or its lines.

As a small extension exercise, add a **Remaining** count to the Count review using the existing line data without a migration. With `[0, null]`, assert that the summary shows one remaining both after relaunch and after archiving. Independently reopen SQLite and confirm the original values, note, assignment ID and cursor.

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


## Connected profile and producer gates

**Startup and custody.** The offline package and its SQLite file are separate from the connected namespace. The connected profile requires `STOCKFLOW_CONNECTED=1`, an owner-selected `STOCKFLOW_CONNECTED_PACKAGE` ending in `.connected`, the exact hosted `STOCKFLOW_AUTH_ORIGIN`, a Supabase `STOCKFLOW_AUTH_PUBLISHABLE_KEY` and a comma-separated `STOCKFLOW_AUTH_PROVIDERS` containing only enabled IDs. The profile validates all fields, rejects offline build flags, sets the corresponding native scheme and requires a matching installed app ID. The Android signing plugin disables release variants for this development profile until a separate publishing configuration is approved. The only public keys are publishable client keys. Expo config is visible to the user. Provider secrets, service-role keys, database URLs and upload keys belong in protected owner-operated stores. [Expo config](../app.config.ts) · [Profile validation](../src/connected/profile.ts)

**Deployment order.** The inventory owner first verifies the StockSync HTTPS workload and PostgreSQL migration in an isolated environment. The identity operator sets up a distinct issuer per environment, proves closed enrollment, and pre-enrolls approved identities. StockSync then verifies the exact issuer's signing keys, allowed algorithm, audience, expiry and token type before resolving `(issuer, sub)` to the existing TeamFlow staff reference and a current StockSync business/site/app grant. The approved scope must be checked on a pinned API database transaction for reads, mutations, exports and replay. Use a migration role for DDL and a constrained runtime role over verified TLS. Use transaction-local scope or authorization predicates on that single checked-out connection. The planned mobile readiness check pairs published health/version with one authorized scoped read and one uniform cross-site denial. Current local StockSync readiness runs in its own loopback service and uses synthetic session credentials. The handset sends no inventory requests to it. [Token claims](https://supabase.com/docs/guides/auth/jwt-fields) · [StockSync OpenAPI](../../../StockSync/stocksync-backend/docs/openapi.yaml)

### Enrollment, provider callbacks and revocation

| Provider | Identifier and owner-side registration |
| --- | --- |
| Google | `google`. Register the Google OAuth web client and approved consent audience for Supabase. Register the exact Supabase provider callback and place its secret in Auth. [Google setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) |
| Microsoft Entra ID | `azure`. Register the app with the approved tenant and configure the tenant URL and web callback. Verify the `email` scope and tenant restriction. [Microsoft setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-azure) |
| Apple | `apple`. Register the web Services ID and domain/return URL for Sign in with Apple. The operator owns the signing key and client-secret rotation. [Apple setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-apple) |
| Facebook | `facebook`. Register the Meta app and exact valid OAuth redirect. Complete any required app review or audience restriction for the intended users. [Facebook setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-facebook) |

Every provider redirects to the issuer’s `https://<project-ref>.supabase.co/auth/v1/callback`. Supabase then redirects to the exact app allowlist entry `<connected-package>://auth/callback`. Register each platform/env explicitly, with no wildcard redirects. The client uses the system browser, S256 PKCE, a one-attempt in-memory verifier, and code exchange. SecureStore keeps the refresh token device-local and the access token stays in process memory. Foreground or restart checks expiration and rotates the refresh token when needed. Logout clears the local session and attempts issuer revocation when a live access token is available. A sign-in failure never confers a business grant. [Native browser flow](https://docs.expo.dev/versions/v58.0.0/sdk/webbrowser/) · [Supabase Auth REST contract](https://raw.githubusercontent.com/supabase/auth/master/openapi.yaml)

The identity operator disables new users and anonymous sign-in at the issuer, leaves public self-service enrollment unavailable, and pre-creates a user for an independently verified workforce member. Use a short-lived administrator invitation to a dedicated, allowlisted enrollment page. The member authenticates there to establish the existing issuer subject. The operator verifies the external provider identity through the approved staff enrollment process before permitting the member to link it from that authenticated session. The StockFlow handset has no self-service linking or enrollment screen. Audit the immutable external provider identity and confirmed mapping. Close manual linking after the approved process. Only after that review can a StockSync administrator grant the stable issuer/subject access to the existing staff ID and exact sites. Never derive a grant from email, domain, user-selected roles or profile fields. Supabase documents automatic linking for matching verified emails. Closing sign-up alone does not prove that an unexpected provider identity cannot link to a staff subject. Keep a provider disabled until the owner can enforce the approved provider binding and demonstrate that a matching-email, unlinked identity gets neither a session usable for the staff grant nor an identity attached to that user. For each enabled provider, observe successful callback to the original subject, browser cancellation, expired refresh, unknown first login with unchanged `auth.users` and `auth.identities`, and immediate denial after a site grant is revoked even with a previously valid token. The fixture suite verifies client handling of issuer outcomes. These final checks need an authorized issuer and physical phone. [Closed signup](https://supabase.com/docs/guides/auth/general-configuration) · [Identity linking](https://supabase.com/docs/guides/auth/auth-identity-linking) · [Auth identities](https://supabase.com/docs/guides/auth/identities)

### StockSync prerequisites

| Owner and v1 surface | Required producer change | Evidence before enabling |
| --- | --- | --- |
| StockSync inventory `GET /api/v1/inventory` | Preserve the wire item fields `skuId`, `sku`, `barcode`, `unit`, `locationId`, `onHand`, `reserved`, `available`, `version` and `updatedAt`. Add approved bearer support, current business/site/app grants, and a verified business↔location and immutable SKU mapping. Require explicit site scope for mobile and uniform denial for inaccessible resources. Document whole units and timestamp semantics | Authorized store A reader obtains 7 each at revision 4 then 0 at revision 5 for `00042`. Store B has no observation for a permitted reader. The same user without a B grant receives no existence signal. Revocation clears the current view and stale v4 cannot replace v5 |
| StockSync receiving `POST /api/v1/receipts` | Add a versioned expected receiving document and line contract without changing the legacy receipt DTO. Check business/site, ordered unit, remaining quantity, expected line and balance revisions and current receiver. Persist movement and response under scoped operation ID plus request hash in the same transaction. Return durable receipt ID, movement ID, remaining, resulting versions and commit time. Reauthorize receipt lookup and replay | Against advice for 5 each, receive 2, lose reply after commit, retry same ID, then use a second authorized reader after restart. It sees the same receipt, exactly one movement of +2 and three remaining. Same ID with changed payload, wrong site, wrong unit or concurrent over-receipt yields no extra movement |
| StockSync counts `POST /api/v1/cycle-counts` | Preserve legacy reconcile for existing users. Provide a staged blind assignment and submit contract with opaque assignment ID, operator, unit, expected assignment/balance revisions and operation ID. Submit stores observations and returns durable submission identity. Explicit approval from a different supervisor rechecks grant, unit and baseline before emitting movement receipt or zero-variance audit | Two counters and a separate supervisor witness hidden expected balances, intervening revision conflict, no self-approval, no B approval or replay, and one authorized posting visible to a second reader |
| Identity operator, TeamFlow and StockSync | Agree environment issuer/audience, stable workforce IDs and a versioned grant/revocation contract. Qualify manual linking, enrollment and existence-hiding outcomes before mobile activation | Operator mapped to M sees A, denied on B, then denied on A and receipt replay immediately after revocation. Unknown login produces neither an identity nor a domain grant |

The consumer [decoder](../src/connected/inventory.ts) uses native string IDs and binds source, external SKU, business, site, unit and local ID to an already verified mapping. It detects invalid rows, missing mappings, absent observations, outages and stale versions. Denial clears the held projection and rejects late responses for that instance. The adapter runs against synthetic fixtures. A live transport depends on the producer gates above. Blind Count and Review draft have no balance input. When connected submission is approved, a draft or pending command must belong to the originating operator, business, site and assignment. Persist the exact expected version, units, immutable operation ID and request fingerprint before sending. After interruption retry only the same operation in the same authorized scope, or ask the producer for its receipt. A disconnected, denied or uncertain result never advances the displayed stock. [Contract proposals and replay diagram](04-DATA-AND-API-CONTRACTS.md#connected-contract-proposal)

### Cutover, recovery and cost rehearsal

The existing owning adapter embeds PGlite. It cannot establish pooled connection behavior or independent server clients. The [PostgreSQL rehearsal](../tools/verify-postgres-recovery.py) extracts the published migration by revision, applies it to a task-owned server on loopback, and compares the clean restored database with the source. It preserves native IDs, balance versions, movements and an existing replay receipt. A fixture role checks scope on two independent connections and expiry of transaction-local settings. No producer schema change is required to run it. The producer still needs its approved native PostgreSQL adapter, migration for grants and new command invariants, and real concurrent API tests.

For cutover, inventory and protect the source snapshot, migrate a copy, and compare row counts, stable IDs, signed movement sums, receipt hashes, grants and site totals on an independent reader. Quiesce the old writer, take a final consistent copy and reconcile any catch-up before switching. Keep the old store read-only through the observation window. Before new writes, revert the app and endpoint to the intact source if reconciliation fails. After new writes, halt posting, preserve the authoritative ledger and recover forward using reconciled receipt replay or compensating movements with audit. Measure backup restore time, data loss, query behavior during cold starts and quota refusal before granting operator access. Keep synthetic fixture artifacts separate from production custody.

The offline profile uses $0 of hosted capacity. For a synthetic connected pilot estimate 10 monthly operators across a single business with 30 inventory and receipt requests per shift, 2 shifts per day and 22 days per month. That is 13,200 requests a month, about 132 MB at 10 KB per result, or 600 requests on a busy day. A test cap of 100 requests/hour implies about 400 database statements/hour at four statements per call. Budget two checked-out runtime connections in a short rehearsal and use direct migration and backup connections only during their windows. A 0.25 CU database active 10 hours on each of 22 days would use 55 CU-hours/month before test and cold-start overhead. Estimate <100 MB combined database and indexes for the first synthetic dataset and <50 MB for one compressed manifest and off-host test backup. Measure actual busy-hour statements and latency, API CPU and response sizes, cold starts, DB disk and connection peaks. These estimates are pilot sizing inputs.

| Candidate | Public allowance and qualification |
| --- | --- |
| Cloudflare Workers and static support pages | Free Workers list 100,000 requests/day and 10 ms CPU/request. A measured compatible adapter and usage/eligibility review are required before hosting the API. The current NestJS entry point, embedded disk DB and process-local sessions do not establish Workers compatibility. Check TLS, transaction pinning, uncached authorization and latency or use an approved compatible host. [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) |
| Supabase Auth | Public Free allowance lists 50,000 MAU, 5 GB egress and two active projects with inactivity pausing. Check aggregate issuer load, callback provider requirements, real rate limits and mail/delivery charges. The pilot assumes no automated transactional mail and needs owner verification of the enrollment channel. [Supabase pricing](https://supabase.com/pricing) |
| Neon PostgreSQL | Public Free allowance lists 100 CU-hours, 1 GB per project, 5 GB egress and a six-hour restore window subject to change limits. Check region, current account headroom, commercial eligibility, backup custody and cost. Measure idle and peak compute with the actual adapter. [Neon plans](https://neon.com/docs/introduction/plans) |

The owner must verify account-wide capacity and free commercial use for the chosen region and providers before any external change. On quota exhaustion the connected read shows unavailable and hides the prior balance. Unresolved commands would stay scoped to the originating operator, with replay disabled until the authorization and service are healthy. Local offline counts remain available in the standalone installation. No paid fallback is part of the plan. [Operations and cost](INFRASTRUCTURE-AND-COST.md)
