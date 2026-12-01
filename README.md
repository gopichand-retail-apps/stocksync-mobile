# StockFlow Mobile

For production implementation, read the [current work orders and release instructions](AGENTS.override.md) together with the existing app specification and universal standard.

**StockSync mobile — barcode lookup and blind stock counts for store and warehouse staff on Android and iOS.**

| Pairs with | Repository |
| --- | --- |
| StockSync web frontend | [stocksync-frontend](https://github.com/gopichand-retail-apps/stocksync-frontend) |
| StockSync API | [stocksync-backend](https://github.com/gopichand-retail-apps/stocksync-backend) |

StockFlow is the mobile workspace for the StockSync system in the [gopichand-retail-apps](https://github.com/gopichand-retail-apps) portfolio. This first slice keeps all data on the device in SQLite and has no server. Posting counts and receipts to the StockSync API belongs to the planned connected phase and is not live.

StockFlow is a native Android and iOS inventory workspace. Its first slice supports a device-local item catalog, barcode, SKU and name lookup, and blind counts saved in SQLite.

**Version 0.1.0** · Local preview for synthetic records in one workspace and location. Shared receiving, inventory posting and staff accounts require the approved connected phase. [Scope and architecture](docs/03-ARCHITECTURE.md#1-approval-decision)

## Stack

- **Mobile:** React Native 0.88, Expo SDK 58 (development client), TypeScript 6, React Navigation 7
- **Device data and scanning:** expo-sqlite (private on-device database), expo-camera barcode scanning
- **Tooling:** Biome, Node.js test runner with coverage gates, Jest UI tests

## Screenshots

| Barcode lookup | Saved observation | Recovered count | Compact dark mode |
| --- | --- | --- | --- |
| <img src="docs/evidence/barcode-lookup.png" alt="Barcode lookup result" width="200"> | <img src="docs/evidence/saved-observation.png" alt="Saved count observation" width="200"> | <img src="docs/evidence/recovered-count.png" alt="Count restored after reopening the app" width="200"> | <img src="docs/evidence/compact-dark-lookup.png" alt="Compact lookup in dark mode" width="200"> |

## Android preview

The bundled, debug-signed preview targets Android 7+ on ARM64 and x86-64 and runs offline without Metro. APK files are not committed to this repository; build one locally with the [bundled preview steps](docs/RELEASE-EVIDENCE.md#local-preview-build-on-windows), then install it on an authorized test device with `adb -s <serial> install -r <path-to-apk>`. iOS native validation needs a Mac with Xcode. [Package verification](docs/RELEASE-EVIDENCE.md#november-26-local-preview-evidence)

The Android offline store rehearsal uses its own package and signing key. The build steps, artifact verification and Play release requirements are in the [V7 release evidence](docs/RELEASE-EVIDENCE.md#v7-offline-android-rehearsal).

## Try the first workflow

1. Create a workspace and location.
2. In **Catalog**, add one or more synthetic items with a name, SKU and barcode. Preserve leading zeros. Choose the barcode format if you know it.
3. Look up an item from **Scan & look up**. You can use the camera after granting permission, or type the code.
4. Open **Work**, create a count, choose the items and save an observation. A saved zero counts as an observation. A blank row remains uncounted.
5. Close and reopen the app. **Work → Resume count** restores the active item and saved observations. **Review draft** shows the complete draft.
6. In **Review draft**, use **Archive draft** to free one of the 100 active slots. Open **Work → Archived drafts** to read or restore it. **Discard draft** requires confirmation and leaves a read-only record under **Discarded drafts**.

## Develop and verify

Use Node 24.15.0, npm 11.12.1 and the platform's native toolchain. Run `npm.cmd ci` from this directory, then use a local Expo development build with Metro on port 5764. OrderFlow uses port 5762. Check StockFlow's port with the workspace probe first. [Android and iOS commands](docs/RELEASE-EVIDENCE.md)

### Run on an Android emulator (Expo development client)

Unset `STOCKFLOW_OFFLINE_STORE`, `STOCKFLOW_OFFLINE_PREVIEW` and `STOCKFLOW_BUNDLED_DEBUG` for the development build. If switching profiles, regenerate the Expo Android directory with `npm.cmd run prebuild:android -- --clean` after preserving any local native edits. Build the debug APK and start Metro:

```powershell
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:EXPO_NO_TELEMETRY = '1'
node ../../scripts/check-ports.mjs 5764
npm.cmd ci
npm.cmd run prebuild:android
Push-Location android
.\gradlew.bat -I "$((Resolve-Path '..\tools\windows-cmake.init.gradle').Path)" '-PreactNativeArchitectures=x86_64' :app:assembleDebug
Pop-Location
adb -s <emulator-serial> install -r android/app/build/outputs/apk/debug/app-debug.apk
adb -s <emulator-serial> reverse tcp:5764 tcp:5764
npm.cmd start
```

Open StockFlow on the emulator and connect the development client to Metro on `127.0.0.1:5764`.

### Checks

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run check:content
npm.cmd run coverage
npm.cmd run test:ui
```

The device stores catalog and draft data in private SQLite. The preview has a single device operator and no server. Remove the app's local data only when you intend to discard the only copy. [Onboarding and data ownership](docs/REAL-DATA-ONBOARDING.md)

## Design and evidence

| Read | Purpose |
| --- | --- |
| [Architecture](docs/03-ARCHITECTURE.md) | Product requirements, StockSync evidence, operating modes, permissions, backlog and approval |
| [Screen design](docs/SCREEN-DESIGN-SPEC.md) | Handheld and tablet wireframes, accessibility and recovery |
| [Data and API contracts](docs/04-DATA-AND-API-CONTRACTS.md) | Proposed on-device repository, StockSync endpoints and transaction rules |
| [Onboarding](docs/REAL-DATA-ONBOARDING.md) | Empty-start setup, import and first receiving workflow |
| [Requirements traceability](docs/REQUIREMENTS-TRACEABILITY.md) | SF-01 through SF-05 with acceptance and evidence status |
| [Devices](docs/DEVICE-COMPATIBILITY.md) · [Release evidence](docs/RELEASE-EVIDENCE.md) | Toolchain, test matrix and build gates |
| [Infrastructure and cost](docs/INFRASTRUCTURE-AND-COST.md) | Isolated development setup and zero-cost limits |

The original [StockFlow V3 handoff](02_REACT_NATIVE_STOCKFLOW.md) and [Universal Application Agent Standard](AGENTS.md) are included byte for byte.
