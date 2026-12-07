# StockFlow verification and release evidence

## Stage A evidence

Inspection date was November 24, 2026, Central time. The StockFlow folder has no Git baseline. Related repository states are recorded in [architecture](03-ARCHITECTURE.md#3-verified-source-boundaries).

| Input | Bytes | SHA-256 |
| --- | ---: | --- |
| Supplied StockFlow V3 ZIP | 48,104 | `2794E827FB99312EF595629FE9F3BADEFF7CBB319F60F02925A70AAEDF99A48B` |
| [Universal Application Agent Standard v2.6.2](../AGENTS.md), also matched to separately supplied copy | 69,680 | `ED3442D9BB56D176CCFB916477BD26950A78598EBDBBE1F8F6766BE984136643` |
| [StockFlow V3 product specification](../02_REACT_NATIVE_STOCKFLOW.md) | 55,608 | `5C30F26B8A8A03149A268F2C2EAB62397A6DAC386AE91F839D32A21DF18426AC` |

| Check | Observed |
| --- | --- |
| Input inventory | The ZIP has exactly the two documented entries. The packaged standard matches the owner-supplied copy. Extracted file hashes checked after copying |
| Workspace runtime | Workspace Node v24.15.0 and its npm 11.12.1 ran. The default PATH Node was v22.13.1. PATH Java reported 21.0.11 and JAVA_HOME refers to a separate JDK 17 setup. Resolve and pin the actual Android build JVM after approval |
| Installed Android SDK | Platform directories 34, 35, 36 and 37.0, build-tools directories 34.0.0 through 37.0.0, and API 35 system-image directory observed. No AVD listed for the current execution account. No StockFlow APK installed |
| Proposed ports | Workspace Node with `scripts/check-ports.mjs 5761 5762` successfully bound and released both loopback ports during discovery |
| Design documentation | Checked 51 relative links and anchors in nine authored files, verified all five requirement IDs, and parsed four diagrams with Mermaid 12.3.0 |
| Proposed palette | Computed 13.68:1 light text, 7.56:1 light action label, 15.45:1 dark text and 10.00:1 dark action label. Packaged theme and semantic state colors remain unmeasured |
| App at Stage A | Design documents and input copies were present. Product build and runtime work began after approval |

## November 26 local preview evidence

| Check | Evidence |
| --- | --- |
| Frozen install | `npm.cmd ci --offline` passed in a clean temporary folder from the supplied lockfile. npm warned about Jest 29 versus the nested Jest watch plugin's Jest 30 peer requirement |
| Quality | Typecheck, Biome lint and format check, and strict content validation passed. Nine Node tests with real SQLite and one React Native Testing Library test passed |
| Critical coverage | Domain and repository measured together at 100% lines, 99.08% branches and 100% functions. Domain alone measured 97.92% branches. Whole-app, statement and changed-code coverage were not measured |
| Dependency and source checks | Gitleaks 8.30.1 found zero matches in the selected app source, tools, tests, content and manifests. Synthetic positive and negative controls behaved as expected. npm audit reported no high or critical findings, 3 moderate with dev packages omitted and 11 moderate including dev packages |
| SDK version check | Expo's online SDK check recommended newer Expo, dev client, splash screen and Jest packages. The validated preview uses the frozen versions below. A version-aligned refresh and verification remain open |
| Android packaging | Node 24.15.0, npm 11.12.1, JDK 17.0.19, Gradle 9.4.1, SDK 37, NDK 27.1.12297006, CMake 3.31.6, React Native 0.88.1 and Expo 58.0.26. Offline Gradle debug build succeeded |
| iOS | Expo exported a Hermes JavaScript bundle on Windows. A Mac, Xcode build, install, physical scanner and VoiceOver evidence remain pending |

The moderate production-tree npm advisories resolve to the Expo build fingerprint dependency and its glob matcher. Fingerprinting does not participate in the handset inventory flow. Developer dependencies have a separate advisory set. Recheck these and run a native dependency/SDK review before release.

**Artifact.** [StockFlow-Android-Preview.apk](../.local/artifacts/StockFlow-Android-Preview.apk) · [Checksum](../.local/artifacts/StockFlow-Android-Preview.apk.sha256). It contains 121,120,816 bytes with SHA-256 `f8415c0b1c0c6f7378be5df49b89c013a8b29835e5bf1f33fb0f0b2e17e54d5d`.

`aapt dump badging` reported `com.localportfolio.stockflow.dev`, version 0.1.0, code 1, min API 24, target API 36, and ARM64 plus x86-64. `apksigner verify --verbose --print-certs` verified APK Signature Scheme v2 with Android Debug certificate digest `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`. The APK contains `assets/index.android.bundle`. Packaged permission inspection found Camera and an application-scoped non-exported receiver permission. The package lacks Android Internet, network-state, local-network, overlay, microphone and shared-storage permissions. The manifest declares disabled cleartext, disabled automatic backup and an explicit data-extraction policy.

The attempted `assembleRelease` run could not retrieve the matching React Android and Hermes release archives. The offline debug build uses cached artifacts and an embedded bundle. Owner release signing, deterministic build comparison, signed upgrade and native release approval remain open.

### Offline Android workflow

The final APK was installed with `adb -P 5046 -s emulator-5592 install -r` on the dedicated Pixel 6 API 35 x86-64 emulator. Only the StockFlow test package was reset. Airplane mode was enabled, Wi-Fi was off and no Metro process or server connection was needed.

The harness created an empty-start workspace, saved two synthetic catalog items, denied camera permission and entered a barcode manually. The truncated code returned no match. The full code `001204100007` resolved to the saved item. The count saved zero and the note “Empty shelf” on the first item, advanced its cursor to the second item and force-stopped the process. After relaunch, **Resume count** opened the second item, and the summary displayed the saved zero, note and distinct uncounted row. [Lookup](evidence/barcode-lookup.png) · [Save result](evidence/saved-observation.png) · [Recovered draft](evidence/recovered-count.png)

The first camera attempts reported a missing lens and later showed a cropped QR image. On November 27, the installed final APK decoded the corrected synthetic QR frame and returned to the lookup result for the saved product with the emulator still offline. The test used the API 35 emulator's rear image input, an emulated front lens, and the final 640 × 480 fixture in `tests/fixtures/stockflow-camera.png`. The app retains manual input when camera access is refused, a mount error is reported or camera startup takes longer than 10 seconds. Physical scanner, keyboard-wedge and field performance measurements remain separate checks. [Android Emulator camera inputs](https://developer.android.com/studio/run/emulator-commandline#common)

The November 27 compact check used an 864 × 1920 emulator display at 432 dpi (320 dp wide), dark mode and Android font scale 2.0. A simulated Enter key submitted the scan field and showed the complete leading-zero code in the result. The control reached the result through vertical scrolling. Tablet, rotation, and assistive technology workflows are still pending. [Compact lookup screenshot](evidence/compact-dark-lookup.png)

## November 28 draft lifecycle and field checks

**Source and scope.** Local working tree on `stockflow/draft-lifecycle`, based on `70de7d9148de2fc134d28ca21d6d92d744e9b46f`. The fast-forward-only pull reported an up-to-date `main`. All data was synthetic. The previous Android preview and the existing StockFlow instructions supplied in the working tree were preserved.

**Migration and dataset.** Schema v2 adds a draft status and a status/ID index inside the startup transaction. Each v1 draft starts active. The fixture uses the v1 schema with 100 assignments, 200 count lines and one workspace. Draft 100 starts at revision 3 on its second line. Its first line has quantity zero and the note “Empty shelf”, and its second line has a NULL quantity. Both catalog items share an exact leading-zero barcode under different formats. The real SQLite test compares every original assignment at migration and all 200 original count lines after restart. It also checks rollback after a forced index conflict, refusal to restore at capacity, stale commands and paged history.

| Local check | Result |
| --- | --- |
| V1 baseline | The v1 repository under Node SQLite created 100 drafts, rejected the 101st and offered no lifecycle action |
| Node and Jest | `npm.cmd run test` passed 12/12. `npm.cmd run test:ui` passed 1/1. `npm.cmd run coverage` passed for the repository and inventory domain at 100% lines, 99.22% branches and 100% functions. Whole-app and changed-code coverage were not measured |
| Static and content | `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run format:check`, `npm.cmd run check:content` and `git diff --check` passed |
| Metro separation | `node ../../scripts/check-ports.mjs 5764` confirmed the StockFlow port was free. Started `npm.cmd start` with `EXPO_OFFLINE=1` and `CI=1`, then `curl.exe -fsS http://127.0.0.1:5764/status` returned `packager-status:running`. OrderFlow uses 5762. The bundled preview runs without Metro |
| Android package | Offline Gradle build passed on Windows with Node 24.15.0, npm 11.12.1, JDK 17.0.19 and Gradle 9.4.1. SDK Build Tools 36.0.0 `aapt dump badging`, `aapt dump permissions` and `aapt dump xmltree <apk> AndroidManifest.xml` confirmed the manifest below. `apksigner verify --verbose --print-certs` and `zipalign -c -P 16 4` passed. A static scan found all load segments in the 23 native libraries per ABI aligned to at least 16 KB. A 16 KB runtime remains pending |
| Android upgrade and lookup | On the `StockFlow_API35` Pixel 6 x86-64 emulator (1080 × 2400, 420 dpi), the baseline APK rejected draft 101. The candidate installed in place with `adb install -r`. With airplane mode on and Wi-Fi off, manual entry worked after camera denial, the stripped-zero code missed, and both matches for `001204100007` waited for a deliberate selection |
| Android draft recovery | Through the v2 UI, archived draft 100, created draft 101 and saved quantity 4. After a force-stop/relaunch, read draft 101 as active and draft 100 as archived with zero, “Empty shelf” and an uncounted row. Restore at capacity was refused. Cancelled discard once, then confirmed it for draft 101 and restored draft 100 to its previously saved second item. A second restart preserved the discarded draft and its quantity |
| Android data reconciliation | After force-stop, read the synthetic app-private SQLite database and WAL using ADB `exec-out run-as com.localportfolio.stockflow.dev cat files/SQLite/stockflow.sqlite` and the corresponding `-wal` path. Python `sqlite3` confirmed schema v2, all original 100 IDs, cursors, creation times and 200 lines, 100 active drafts, one discarded draft, and successful integrity and foreign key checks |
| Granted camera | The optional `--camera-fixture` leg and a fresh-process retry on the candidate did not decode the test QR. CameraX reported a capture-session configuration timeout. Used the offered manual fallback and successfully looked up `BOLT-01`. The November 27 synthetic decode belongs to the baseline APK |

**Local APK manifest.** `android/app/build/outputs/apk/debug/app-debug.apk` is 121,127,640 bytes with SHA-256 `58ce94fa1600a5695f6a2db45fbb82c30e5c852899f2a619729377ecba7e14ce`. It embeds the JS bundle, uses `com.localportfolio.stockflow.dev` with versionName 0.1.0 and versionCode 1, and contains ARM64 and x86-64 libraries. It targets API 36 and has minimum API 24. The Android Debug certificate matches the baseline APK at `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`. The manifest grants Camera and the app-scoped non-exported receiver permission, disables backup and cleartext, and references explicit data extraction rules. The package has no Android Internet permission. Google Play currently requires API 36 or higher for standard phone submissions. [Play target API requirement](https://support.google.com/googleplay/android-developer/answer/11926878)

### Reproduce the upgrade

Use a Windows shell with the workspace Node and the configured Android SDK. Build from the bundled Android debug profile below with `--offline --max-workers=2` added to the Gradle command. Keep the November 26 debug APK and leave the candidate at the separate Gradle output path. Launch the dedicated, disposable API 35 x86-64 AVD using the QR fixture and a separate ADB server. The harness verifies the AVD name before it writes any test data. The reset applies to the synthetic app fixture on that emulator.

```powershell
$env:ANDROID_SDK_ROOT=$env:ANDROID_HOME
$env:ANDROID_AVD_HOME=(Resolve-Path '.local/avd').Path
$env:ANDROID_ADB_SERVER_PORT='5046'
$stockflowCamera=(Resolve-Path 'tests/fixtures/stockflow-camera.png').Path
& "$env:ANDROID_HOME/platform-tools/adb.exe" -P 5046 start-server
& "$env:ANDROID_HOME/emulator/emulator.exe" -avd StockFlow_API35 -port 5592 -read-only -no-snapshot -no-window -no-audio -gpu swiftshader_indirect -camera-back "imagefile:$stockflowCamera" -camera-front emulated
```

After Android reports boot complete, run the fixture and witness in a second shell.

```powershell
$env:Path="$(Resolve-Path '../../.tools/node-v24.15.0-win-x64');$env:Path"
$stockflowFixture=Join-Path (Resolve-Path '.local').Path ('draft-v1-' + [DateTime]::UtcNow.ToString('yyyyMMddHHmmss') + '.sqlite')
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --input-type=module -e "import { DatabaseSync } from 'node:sqlite'; import { seedV1DraftCap } from './tests/fixtures/v1-draft-cap.ts'; const db = new DatabaseSync(process.argv[1]); seedV1DraftCap(db); db.close()" "$stockflowFixture"
$stockflowBaseline='.local/artifacts/StockFlow-Android-Preview.apk'
$stockflowCandidate='android/app/build/outputs/apk/debug/app-debug.apk'
python tools/android-witness.py emulator-5592 --adb-port 5046 --reset-test-app --lifecycle-upgrade $stockflowBaseline $stockflowCandidate $stockflowFixture --evidence .local/witness-lifecycle
```

### Promotion and open items

| Environment | Status and owner |
| --- | --- |
| Local debug | This working tree and synthetic fixture are the review units. No provider capacity is required and estimated incremental hosting cost is $0 |
| Hosted staging | No deployment or StockSync inventory endpoint is configured. A public support and privacy site and any connected pilot require owner authorization and actual free-plan/headroom verification. StockSync would remain the inventory writer |
| Play test track | The owner needs to approve a permanent package ID and upload key custody. Expo and the generated native project currently select the development ID, and the generated release build type selects debug signing. The release engineer needs to align Expo/native identity, use a monotonic versionCode and produce a signed ARM64 AAB. Check package/signer against the approved Play record, audit the final bundle and verify native library alignment and a 16 KB runtime. [Android 16 KB verification](https://developer.android.com/guide/practices/page-sizes) |
| Physical pilot | An authorized tester needs to install and upgrade from the intended track and repeat offline counting, denial/manual fallback, real barcode camera scans and TalkBack. Validate rugged wedge input on the specific approved hardware and iOS on a supported Mac/device |
| Production | Publication and rollout await owner approval, track results, declaration and listing review, privacy/support URLs, assigned support ownership and tested backup/restore for operational data. Local SQLite upgrade verification covers records already on the device |

Pilot the signed build on the intended track with synthetic data first. Verify the v1-to-v2 upgrade before expanding distribution. If the pilot uncovers a migration or runtime defect, halt promotion and ship a higher-version forward fix after checking the fixture and an authorized backup/restore rehearsal. The v1 binary rejects schema v2, so downgrading in place would block access to the drafts. Discarded draft history stays on-device for the life of that local store.

## November 28–29 deep review remediation

**Source and scope.** Local working tree on `stockflow/durable-saves-search` at reviewed commit `5f3a41f53e16581be5569f25e6854a1b74c80801`. Fetched `origin/main` at `70de7d9148de2fc134d28ca21d6d92d744e9b46f` and `origin/stockflow/draft-lifecycle` at the reviewed commit. Ancestry checks and fast-forward-only merges confirmed that both were already included. This patch uses synthetic data and requires no additional schema migration or hosted capacity. Incremental cost was $0.

| Finding | Reproduced behavior | Change and verified result |
| --- | --- | --- |
| ST1 · Confirmed saves | The reviewed catalog and count screens showed a generic failure after a synthetic commit followed by a rejected read. Both new success assertions failed when run against the reviewed source. The test catalog already had one item and the count already had a stored zero | The screens display the committed item or count revision and offer a read-only refresh. React Native screen tests verified one save across refresh retry, true failures preserving input, duplicate SKU feedback, dirty note changes and cursor movement. Real SQLite tests injected lost and failed commit acknowledgments, confirmed by identity, reopened the file and verified one product and one revision-2 zero observation |
| ST2 · Name search | A real SQLite fixture with 25 identical item names returned only 20 | The scan screen offers next and previous pages. SQLite tests covered 0, 1, 20, 21 and 25 matches with mixed-case SKUs and tied names. Each of 25 IDs appeared once. Screen tests selected BOLT-25 by name, retried a failed page, rejected an obsolete search result and handled a later camera capture. Existing exact matching still distinguishes the two aliases for `001204100007` |
| ST3 · Catalog policy | The existing preview refused admission at 1,000 and stored historical labels through product references | The bounded-preview option keeps the catalog append-only. The 1,000th insert succeeded and the 1,001st was refused. The owner still needs to approve correction, retirement, reuse and historical labels for ongoing use. The safe synthetic operator path is documented under [device flow](03-ARCHITECTURE.md#implemented-device-flow) |

The changes touch `public/stockflow.model.json`, `src/data/{database,repository}.ts`, `src/domain/inventory.ts`, `src/features/{catalog,count,scan}.tsx`, `src/shared/{focused-data,operation}.ts`, `tests/durable-saves.ui.tsx`, `tests/repository.test.ts`, `tests/fixtures/v1-draft-cap.ts`, `tools/android-witness.py`, `docs/03-ARCHITECTURE.md`, `docs/04-DATA-AND-API-CONTRACTS.md` and this evidence record.

### Local checks

Run from the StockFlow root on Windows with Node 24.15.0 and npm 11.12.1:

```powershell
git diff --check
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run format:check
npm.cmd run check:content
npm.cmd run test
npm.cmd run test:ui
npm.cmd run coverage
python -m py_compile tools/android-witness.py
```

For the baseline, `git archive --format=zip --output=.local/deep-review-baseline-5f3a41f.zip 5f3a41f` exported the reviewed source. In a temporary extraction with the existing frozen dependencies and the two save regression scenarios, `npm.cmd run test:ui -- --runTestsByPath tests/durable-saves.ui.tsx` reproduced both missing success states. On the same revision, `npm.cmd run test` reproduced the 20-of-25 name-search failure against SQLite.

The repository and domain suite passed 15/15 tests and the React Native suite passed 7/7. Coverage for the measured repository and domain was 100% lines, 99.29% branches and 100% functions. The static, content and Python checks passed. The write and refresh faults were injected at repository or screen boundaries. They were not injected into the Android APK.

### Android preview and compatibility

Build using the bundled offline Windows profile below and add `--offline --max-workers=2 --console=plain` to the Gradle command. The reference v1 APK remains in `.local/artifacts/StockFlow-Android-Preview.apk`. The updated debug APK is in `android/app/build/outputs/apk/debug/app-debug.apk`.

The device test uses a separate, disposable Pixel 6 API 35 x86-64 AVD named `StockFlow_API35` with its own `ANDROID_AVD_HOME`, ADB port 5048 and emulator port 5588. The fixture has 26 catalog products including 25 identical bolt names, 100 assignments and 200 count lines. The original draft 100 is at revision 3 with zero, “Empty shelf” and an untouched second line.

```powershell
$fixture=Join-Path (Resolve-Path '.local').Path ('deep-review-v1-' + [DateTime]::UtcNow.ToString('yyyyMMddHHmmss') + '.sqlite')
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --input-type=module -e "import { DatabaseSync } from 'node:sqlite'; import { seedV1Review } from './tests/fixtures/v1-draft-cap.ts'; const db = new DatabaseSync(process.argv[1]); seedV1Review(db); db.close()" "$fixture"
python -u tools/android-witness.py emulator-5588 --adb-port 5048 --reset-test-app --review-upgrade '.local/artifacts/StockFlow-Android-Preview.apk' 'android/app/build/outputs/apk/debug/app-debug.apk' "$fixture" --evidence '.local/witness-deep-review-final'
```

The final APK installed over the v1 preview in place. The emulator selected BOLT-25 through **Next results**, denied camera access and resolved the original leading-zero code through explicit choice. It saved one WASHER-01, edited the first count line and resumed on the second after force-stop and relaunch. The summary showed 0 each, “Still empty” and a separate uncounted line. The witness copied the app-private database and its write-ahead log after the app stopped. SQLite reconciled all 26 original products and aliases, exactly one new product, all 100 assignment IDs and 200 count lines. Draft 100 alone advanced to revision 6. The intended note was the only count-line change. Schema v2, integrity and foreign keys passed. Local screenshots and the copy are in `.local/witness-deep-review-final`.

The final debug APK contains 121,135,772 bytes with SHA-256 `417dc8da87d67a17e259d74fae873553c7a9d76e0fbf9145c54b55746904bd8c`. SDK Build Tools 36.0.0 `aapt dump badging`, `aapt dump permissions` and `aapt dump xmltree <apk> AndroidManifest.xml` verified package `com.localportfolio.stockflow.dev`, version 0.1.0 and code 1, minimum API 24, target API 36, ARM64 and x86-64. The manifest grants Camera and the app-scoped receiver permission, excludes Internet access and disables automatic backup and cleartext. `apksigner verify --verbose --print-certs` verified the Android Debug v2 signature with certificate SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`. `zipalign -c -P 16 4` passed, and `python -m zipfile -l` listed the embedded JavaScript bundle. A static ELF inspection checked 23 native libraries per ABI and found all load segments aligned to at least 16 KiB. The installed base APK hash matched the final build, and Android reported airplane mode on and Wi-Fi off.

Hosted staging, the signed Play candidate and production publication remain owner-gated. Physical barcode scans, rugged wedge input, TalkBack, a 16 KiB Android runtime and iOS device verification remain open. The release engineer also needs the owner-approved permanent ID and signing arrangement. The connected inventory rollout requires an authorized StockSync contract and deployment decision.

## Build and release plan

The development build uses `com.localportfolio.stockflow.dev`. The Android offline store profile and owner gates are documented in the [V7 rehearsal](#v7-offline-android-rehearsal). The product version, original icon/adaptive icon/splash, native permission copy and disabled remote updates come from common Expo configuration. A future connected artifact would require an approved HTTPS endpoint with a trusted certificate.

Use local Expo prebuild and the pinned Gradle wrapper to build the signed app bundle. Verify the bundle with bundletool and compare the package, certificate and version against the approved Play record. Verify the installed release with Metro stopped. On the intended test track, repeat the package upgrade, database reconciliation, first launch, main workflow and offline checks on physical hardware. [Android signature tool](https://developer.android.com/tools/apksigner)

For iOS on a compatible Mac, generate the iOS workspace with the matching Expo SDK, build for a supported simulator and test packaged layout/recovery. Use an authorized physical iPhone for scanner and VoiceOver evidence. Record signing, provisioning/expiry and entitlements separately. The signed Android and iOS releases, publish action, and public links require release authorization. [Device compatibility](DEVICE-COMPATIBILITY.md)

## Local preview build on Windows

The development build uses the native Expo client and a loopback Metro server. Prebuild Android with the preview variables unset, assemble a regular debug APK and use ADB reverse port 5764 on the dedicated StockFlow emulator. Start Metro with `npm.cmd start`. OrderFlow uses port 5762.

For the bundled offline preview, use the task folder and the following local build commands. Use `--offline` for Gradle when the matching dependency cache is already populated. The native generation flags embed the JavaScript bundle, omit the Expo developer launcher, disable React Native development support and remove Android Internet permission. A debug key is used for local evaluation.

```powershell
$env:Path="$(Resolve-Path '..\..\.tools\node-v24.15.0-win-x64');$env:Path"
$env:ANDROID_SDK_ROOT=$env:ANDROID_HOME
$env:EXPO_NO_TELEMETRY='1'
$env:STOCKFLOW_OFFLINE_PREVIEW='1'
$env:STOCKFLOW_BUNDLED_DEBUG='1'
npm.cmd ci
npm.cmd run prebuild:android
$stockFlowInit=(Resolve-Path 'tools\windows-cmake.init.gradle').Path
Push-Location android
.\gradlew.bat -I "$stockFlowInit" '-PreactNativeArchitectures=x86_64,arm64-v8a' :app:assembleDebug
Pop-Location
```

If switching profiles, regenerate only the generated native project with `npm.cmd run prebuild:android -- --clean` after preserving any local native edits. For Android install and verification, use an explicitly selected device. The witness harness runs only against the dedicated `StockFlow_API35` emulator. Its optional `--reset-test-app` switch clears the synthetic preview data on that emulator. To run the additional camera exercise, start the virtual device using the QR image in `tests/fixtures/stockflow-camera.png` as the rear camera source and add `--camera-fixture` to the witness command. Physical cameras and wedge devices need independent checks. [Android Emulator camera inputs](https://developer.android.com/studio/run/emulator-commandline#common)

```powershell
python tools/android-witness.py emulator-5592 --adb-port 5046 --reset-test-app
```

## V7 offline Android rehearsal

The rehearsal uses the bounded offline catalog and blind count workflow. The SQLite schema remains at version 2. It retains the existing v1-to-v2 draft lifecycle migration and consumes no hosted capacity. Incremental build and application hosting cost was $0. The disposable rehearsal ID `com.localportfolio.stockflow.rehearsal` is separate from the debug preview and the future Play identity.

### Source and signed artifact

The November 29 build used branch `stockflow/durable-saves-search` at `5f3a41f53e16581be5569f25e6854a1b74c80801` with the reviewed V6 changes and the V7 changes, including untracked source and tests. Fetched `origin/main` at `70de7d9148de2fc134d28ca21d6d92d744e9b46f`. The working branch already contained it. A temporary Git index captured source tree `6a3b147256230c7d3a1dd50af35a45842c872e25` without staging any change in the user's index. The clean build used an extraction of `.local/v7/stockflow-source-6a3b147256230c7d3a1dd50af35a45842c872e25.zip`, SHA-256 `65fd55ae4b9960c20b42b03b153ef8f6f95146adda0fec2c5173aa77df56b7ea`. The V7 documentation was written after the checkpoint.

| Check | Result |
| --- | --- |
| Local AAB | `.local/v7/StockFlow-V7-Rehearsal-arm64-v2.aab`, 25,740,716 bytes, SHA-256 `201fdfdd1725df4ce95df56127b2236bffb3e3f2d5c92b2a4d753df7b5713f34` |
| Local ARM64 APK | `.local/v7/StockFlow-V7-Rehearsal-arm64-v2.apk`, 33,148,946 bytes, SHA-256 `74606ae5eac519ec8297a3119c4a3db3a87d0edc0bc375cd4c1f784a44070314` |
| Identity | `com.localportfolio.stockflow.rehearsal` · version 0.1.0 · versionCode 2 · minimum API 24 · target API 36 · compile API 37 · ARM64 |
| Signing | Self-signed local rehearsal certificate SHA-256 `def543f77045bdd5ac9551126d47e99f0d9e5cbe3711dab24ed753247f85054c`. The same certificate signs the bundletool-generated test APK. APK Signature Schemes v2 and v3 verified |
| Build environment | Windows, Node 24.15.0, npm 11.12.1, JDK 17.0.19, Expo 58.0.26, React Native 0.88.1, Gradle 9.4.1, NDK 27.1.12297006, CMake 3.31.6 and Android Build Tools 37.0.0. The clean offline build took 35m 49s. Artifact inspection used Build Tools 36.0.0 |
| Bundle content | Bundletool 1.18.3 validated the AAB. The base module embeds `assets/index.android.bundle` and the ML Kit barcode recognition models. It declares Camera and an app-scoped signature permission for unexported receivers. Backup, device transfer and cleartext are blocked. The Expo development launcher and generated Expo scheme are absent |
| Native alignment | Bundletool reports `PAGE_ALIGNMENT_16K`. All 23 ARM64 ELF libraries have 16,384-byte aligned load segments. The extracted APK passed `zipalign -c -P 16 4`. [Android 16 KB verification](https://developer.android.com/guide/practices/page-sizes) |
| Tests | Typecheck, lint, format, localized content and `git diff --check` passed. 15 domain/SQLite tests and 8 React Native screen tests passed. Measured repository/domain coverage was 100% lines, 99.29% branches and 100% functions. Expo rejected a missing or disposable production package, an unadvanced versionCode and mixed preview/store flags. Gradle rejected absent signing credentials |
| Preview independence | A second clean Expo prebuild generated the bundled debug profile with `com.localportfolio.stockflow.dev`, JavaScript bundling enabled for debug, offline permissions and release variants disabled |

### Configuration and reproduction

Start in a clean extraction of the source checkpoint or a clean checkout of its reviewed contents. Install frozen npm dependencies with Node 24.15.0 and npm 11.12.1. The following arguments are public build settings. Provide each `STOCKFLOW_STORE_KEYSTORE`, `STOCKFLOW_STORE_STORE_PASSWORD`, `STOCKFLOW_STORE_KEY_ALIAS` and `STOCKFLOW_STORE_KEY_PASSWORD` to this shell from the local rehearsal key or the approved protected upload-key store. `STOCKFLOW_STORE_KEYSTORE` is an absolute path. Clear both preview flags before generating the store variant.

```powershell
$env:ANDROID_SDK_ROOT=$env:ANDROID_HOME
$env:EXPO_NO_TELEMETRY='1'
$env:EXPO_OFFLINE='1'
$env:STOCKFLOW_OFFLINE_STORE='rehearsal'
$env:STOCKFLOW_STORE_PREVIOUS_VERSION_CODE='1'
$env:STOCKFLOW_STORE_VERSION_CODE='2'
npm.cmd ci --offline --no-audit --no-fund
npm.cmd run prebuild:android -- --clean
$init=(Resolve-Path 'tools/windows-cmake.init.gradle').Path
Push-Location android
.\gradlew.bat -I "$init" --offline --build-cache --max-workers=2 --console=plain :app:bundleRelease
Pop-Location
```

To generate the authorized Play build, set `STOCKFLOW_OFFLINE_STORE=release` and `STOCKFLOW_STORE_PACKAGE` to the permanent Play package. Set the previous allocation from the owner’s Play record, using 0 for a new app. Choose a higher versionCode. The bundle signer must match the Play upload certificate. Play-delivered installs and updates use the separate app-signing certificate. Inspect both certificate fingerprints in Play Console before any upload or hardware upgrade. [Play App Signing](https://support.google.com/googleplay/android-developer/answer/9842756)

Audit the signed file with `java -jar bundletool-all-1.18.3.jar validate --bundle=<aab>`, `dump manifest --bundle=<aab>` and `dump config --bundle=<aab>`. Use `jarsigner -verify <aab>` and `keytool -printcert -jarfile <aab>`. Use bundletool `build-apks --mode=universal` with the same test key for local sideloading, then inspect the extracted `universal.apk` with `aapt dump badging`, `aapt dump permissions`, `apksigner verify --verbose --print-certs` and `zipalign -c -P 16 4`. The test key gives a self-signed certificate warning. JDK 17 also warned about JAR streaming order when it verified the bundle as a file.

### Emulator and hardware results

On the dedicated API 35 x86-64 emulator, Android installed the ARM64-only APK through native translation and reported `primaryCpuAbi=arm64-v8a`. Launch failed before the workspace appeared. SoLoader searched the APK's x86-64 library directory and reported that it could not load `libreactnative.so`. The signed bundle contains that library in `lib/arm64-v8a`. Use native x86-64 for emulator behavior and physical ARM64 hardware for the exact store bundle.

The separate `StockFlow_V7_16K` emulator used Google's Android 16 x86-64 Google APIs page-size image, revision 7. The archive SHA-1 matched the published SDK catalog. `adb -P 5052 -s emulator-5620 shell getconf PAGE_SIZE` reported `16384`. The local release builds used the rehearsal profile and `-PreactNativeArchitectures=x86_64`. The reference used versionCode 1 and the candidate used code 2. Both used the same rehearsal certificate and passed APK signature and ZIP alignment verification.

| Emulator artifact | SHA-256 |
| --- | --- |
| `.local/v7/StockFlow-V7-Rehearsal-x86_64-v1.apk` | `e40b0a4ef992742f5ac0220fe4463023ca11468de7b656bf16e7407b602a6a32` |
| `.local/v7/StockFlow-V7-Rehearsal-x86_64-v2.apk` | `dc96121846f40ca2348b8748871240c7371a8fefdbba7fb5c9ed6509096d235e` |

The November 29–30 emulator run began with a fresh code-1 installation. With airplane mode enabled and Wi-Fi off, the workspace and two products were created through the UI. After camera denial, manual lookup rejected the stripped code and found `001204100007` with its leading zeros. A two-line draft preserved zero, “Empty shelf”, an uncounted line, and the cursor on the second item after force-stop. The app-private SQLite snapshot passed integrity and foreign-key checks. The original Android automation needed an explicit check before using Back to dismiss the keyboard. Otherwise the count screen's discard confirmation interrupted the test.

The same-key upgrade used 999 products and barcode aliases, 98 active drafts, one archived draft, one discarded draft and 200 count lines. The verifier copied the synthetic app-private SQLite database and its WAL on the rooted test emulator after stopping the app. All rows in the five domain tables matched across code 1 and code 2, including IDs, labels, revisions, saved cursors, quantities and notes. Schema version 2 and the integrity and foreign-key checks passed before and after the upgrade. The older preview's v1 schema migration remains covered by the separate lifecycle test above.

On code 2, name lookup selected `BOLT-25` through **Next results**. The catalog admitted `WASHER-01` as item 1,000 and declined item 1,001 with instructions to keep the installation and continue counting existing items. After a restart, Work resumed draft 100 on its second item. The summary retained zero, “Empty shelf” and the uncounted line. The final SQLite comparison found exactly one new product and alias. All workspace, assignment and count-line rows were identical to the pre-upgrade snapshot.

At Android font scale 2.0, the lookup field and count summary remained reachable. The granted-camera leg failed to decode the synthetic QR because CameraX timed out waiting for the emulator capture session to configure. StockFlow displayed its camera-start error. **Enter code manually** returned to lookup, where `BOLT-01` resolved to barcode `001204100007`. Real barcode capture remains a physical-device gate.

TalkBack bound on the emulator. The lookup field, Camera and Work controls remained labeled in the Android accessibility tree after StockFlow relaunched. Spoken announcements, touch exploration and the full workflow with TalkBack remain physical-device checks.

The local witness and evidence are under `.local/v7`. The fixture `v1-store-fixture.sqlite` was generated with `seedV1Review` from `tests/fixtures/v1-draft-cap.ts`. The witness turns it into the mixed-status, 999-item fixture before copying it to the dedicated emulator. With code 1 installed on a rooted `StockFlow_V7_16K` emulator, run the following from the app root to reproduce the upgrade and capacity checks.

```powershell
$evidence='.local/v7/witness-x86-16k'
python -u .local/v7/witness-store.py emulator-5620 seed '.local/v7/v1-store-fixture.sqlite' --adb-port 5052 --evidence $evidence
python -u .local/v7/witness-store.py emulator-5620 upgrade '.local/v7/StockFlow-V7-Rehearsal-x86_64-v2.apk' --adb-port 5052 --evidence $evidence
python -u .local/v7/witness-store.py emulator-5620 workflow --adb-port 5052 --evidence $evidence
```

### Draft store listing and reviewer journey

**Short description** — Look up items and save offline count drafts on one Android device.

**Full description** — Create a workspace and a catalog of up to 1,000 items. Scan a barcode with your camera or look up an item by barcode, SKU or name. Record counted quantities and notes, resume drafts after closing StockFlow, and archive finished work to free an active draft slot. Counts are local observations. Keep the installation to retain its catalog and count history.

| Listing promise | Review journey |
| --- | --- |
| Local catalog | On a fresh install enter a workspace and location. Open Catalog, add a synthetic item with a SKU and barcode starting with zero, and see the saved item. Saved items keep their original identity |
| Lookup with or without the camera | Enter the exact code, SKU or item name on Scan & look up. Browse Next results for a broad match. In Use camera, deny the permission and choose Enter code manually. The camera needs an optional Android permission |
| Offline draft and restart | Turn on airplane mode. Open Work, select catalog items, save a quantity of 0 with a note, advance to the next item and relaunch. Resume the active draft and review its saved and uncounted lines |
| Archive and history | Review a count, archive it, and find it in Archived drafts. Restore it when an active slot is available. Confirmed discard retains a read-only record |

Reviewers can perform the journey without a login, organization enrollment, Metro or a backend. Draft screenshots should show the local catalog, manual or camera lookup and a recovered observation on the approved build. Keep receiving, posting, shared inventory, synchronization, recurring catalog edits and camera wedge support out of this listing.

### Privacy and support drafts for owner review

**StockFlow Privacy Policy** — StockFlow saves the workspace and location name, catalog items, barcodes, count observations, notes and draft history in private storage on your Android device. StockFlow uses your camera with permission to read barcodes. Camera images are processed on the device. You can use manual lookup without the camera. There is no StockFlow account or server for these records. Android backup and transfer of this app’s records are disabled. Records stay on this installation until you clear StockFlow’s app storage or uninstall it. Either action permanently removes the local catalog and drafts. StockFlow has no restore workflow for a lost or reset device.

**StockFlow support** — Use Scan & look up for barcode, SKU and name searches. Enter the full value including any leading zeros. If the camera is unavailable, choose Enter code manually. To resume work after closing the app, open Work and choose Resume count. When the catalog is full, continue counting existing items and preserve the installation to retain its history. For help, contact the StockFlow support address supplied by the publisher. Share the app version, Android version and a description using sample data.

Before publication, the owner must supply the real publisher contact, publish a public privacy-policy URL and support URL, and approve the local privacy text against that policy. The app stores operational records locally and has no account creation, developer telemetry or ad SDK configured. The code-2 rehearsal manifest included Expo Camera's optional Google Play services `barcode_ui` preload. The code-3 profile removes that manifest entry. StockFlow calls its own camera view, which uses the bundled ML Kit barcode model, and offers manual fallback. [Play User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311) · [Code Scanner module installation](https://developers.google.com/ml-kit/vision/barcode-scanning/code-scanner)

| Data safety review item | Evidence and publication decision |
| --- | --- |
| Workspace, catalog, counts, notes and lookups | The offline workflow uses app-private SQLite and has no StockFlow account or data sync. Android backup and device transfer are explicitly excluded. Clearing app storage or uninstalling removes the on-device copy. On-device processing falls outside Play's off-device collection definition. [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469) |
| Camera and bundled barcode recognition | Camera is requested for scanning and denied access has manual fallback. StockFlow does not retain camera images. Confirm live barcode capture with the final track candidate. [ML Kit barcode scanning](https://developers.google.com/ml-kit/vision/barcode-scanning/android) |
| SDK diagnostics and identifiers | Google documents app and device characteristics, a per-installation identifier for bundled features, configuration, latency and feature events or error codes. The package omits Android Internet permission. Exercise a real scan with the final track build and establish whether Google system services transmit any SDK metrics before submitting Data safety. [ML Kit disclosures](https://developers.google.com/ml-kit/android-data-disclosure) |
| Account deletion | Workspace creation initializes local records without creating a StockFlow account. Include the local deletion method in the public policy. [Account deletion applicability](https://support.google.com/googleplay/android-developer/answer/13327111) |

### November 30 in-app privacy follow-up

**Privacy policy** opens and closes during setup and from **Scan & look up**. The English and Arabic text is bundled with the app. Opening the policy leaves setup fields and the lookup query intact. Typecheck, lint, formatting and locale verification passed. The automated suites passed all 15 domain and SQLite tests and 10 screen tests. The initial new setup test used an unavailable accessibility matcher. The corrected test queries the native button's expanded state.

For the code-3 rehearsal, use the configuration above with `STOCKFLOW_STORE_PREVIOUS_VERSION_CODE=2` and `STOCKFLOW_STORE_VERSION_CODE=3`. Keep the existing disposable certificate. Use `-PreactNativeArchitectures=arm64-v8a,x86_64` for this rehearsal so one signed bundle can generate an APK for the 16 KB x86-64 emulator as well as include ARM64. The production profile requires ARM64. The older ARM64-only code-2 artifact remains a separate build.

The clean prebuild and signed Gradle bundle used branch `stockflow/durable-saves-search`, base commit `5f3a41f53e16581be5569f25e6854a1b74c80801`, and archived tree `1d3297c5d7e6565ec10f92cc35a0dea1ea27473e`. The updated root matched all of the archived runtime and packaging inputs. The review archive `.local/v7/privacy/stockflow-review-68081cc3fa2cc09b3b85ff599d1ac471f056309e.zip` includes the corrected test and documentation through the Data safety review. Gradle 9.4.1 completed the bundle in 12m 54s. Expo introspection retained the bundled preview's separate development ID, network block and existing scanner manifest behavior.

| Code-3 artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| `.local/v7/privacy/StockFlow-V7-Rehearsal-Privacy-v3.aab` | 40,017,495 | `adb7b2d42a40cd73b0dfb64b329625102059452814c511108a2a661f72bf642f` |
| `.local/v7/privacy/StockFlow-V7-Rehearsal-Privacy-v3.apk` | 59,598,576 | `02b4bcab03cab5994db8607aefb408f4b249eaffae6cc563df811b0908489c62` |

The bundle and APK have the code-2 rehearsal certificate fingerprint, `def543f77045bdd5ac9551126d47e99f0d9e5cbe3711dab24ed753247f85054c`. Bundletool validation, APK signatures v2/v3 and `zipalign -c -P 16 4` passed. The final package has target API 36, a bundled JavaScript asset and the ML Kit barcode model. All 23 ARM64 and 23 x86-64 libraries passed the 16 KB ELF alignment check. The final manifest retains Camera, the app-scoped receiver permission and the backup/transfer exclusions. It omits Internet permission and the Google Code Scanner preload.

On the dedicated Android 16 x86-64 emulator with 16 KB pages, the same-key install upgraded code 2 to code 3 in place with airplane mode on and Wi-Fi off. The local UI opened and closed the full privacy disclosure without clearing the leading-zero lookup input. Emulator Pixel Launcher and System UI dialogs initially overlaid StockFlow. Once the emulator returned focus, the app checks resumed from the saved pre-upgrade state. The before and after SQLite snapshots matched every row in all five domain tables, including 1,000 catalog items, 100 drafts and 200 lines. SQLite integrity and foreign-key checks passed. Both snapshots and the UI witness are in `.local/v7/privacy/witness`.

At Android font scale 2.0, the disclosure opened and scrolled to the Android retention heading. The first enlarged-text attempt timed out before opening the disclosure. The retry waited for the enlarged button layout before tapping and captured `privacy-large-type.png`. From the app root, `python -u .local/v7/privacy/audit.py` independently rechecks the packaged manifest, assets, native libraries and file digests. With the dedicated emulator running the saved rehearsal state, `python -u .local/v7/privacy/witness.py` reproduces the update from code 2. Use `--resume` after installing code 3 if the pre-upgrade snapshot already exists.

### Track and rollout gates

| Environment | Gate |
| --- | --- |
| Local | Rehearsal uses a disposable ID, a test certificate and synthetic records. Keep the existing preview installation for its history. The candidate's package ID has a separate Android data directory |
| Hosted staging | The app requires no service. Hosting the approved privacy and support material requires a separately authorized public destination and a verified $0 plan |
| Play test track | The owner supplies the permanent application ID, latest reserved versionCode, upload-key custody and Play App Signing setup. Run the signed track artifact on an authorized ARM64 phone. Verify a fresh install, data-preserving upgrade, real barcode, camera denial, airplane mode, large fonts, TalkBack and the app's actual permission and SDK behavior. Confirm account-specific closed-test requirements in Play Console. [Play testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465) |
| Production | Owner approval follows the test-track report, privacy and Data safety sign-off, content rating, audience selection, screenshots, support ownership and an explicit decision to offer the bounded offline edition. For operational records, agree on data-loss tolerance and test an approved backup/restore workflow before adoption |

Start with synthetic internal testing, then run the closed test if Play Console requires it. Preserve the signed artifact and monitored version. Halt promotion on data discrepancies, failed scans, startup crashes or worsening ANRs. Keep affected installations intact and issue a higher-version forward fix after reconciling a copy of the synthetic fixture. An older app that supports only schema v1 cannot read a schema v2 database.


## December 4–5 count recovery and connected-profile verification

| Source | Revision and environment |
| --- | --- |
| StockFlow | Reviewed `1a6a18eff6c3111f5b04cfc83f576d6cd0d26f11` as the parent of the uncommitted implementation on `stockflow/count-recovery-and-connected-profile`. Fetched main `70de7d9148de2fc134d28ca21d6d92d744e9b46f` and verified it was already an ancestor |
| StockSync | Read the v1 OpenAPI and owning source at `b3312d4edb819c597be5a355ac0fc9aaf091e797`. OpenAPI version 1.0.0, prefix `/api/v1`, synthetic session auth and embedded PGlite adapter |
| Test host | Windows PowerShell, workspace Node 24.15.0 and npm 11.12.1. Node’s native SQLite engine used isolated temporary files. PostgreSQL 18.4 used a fresh task-owned cluster on `127.0.0.1:55428`. Native build toolchain uses Microsoft JDK 17.0.19 |

From the StockFlow root:

```powershell
$env:Path = "$(Resolve-Path '../../.tools/node-v24.15.0-win-x64');$env:Path"
npm.cmd test
npm.cmd run test:ui
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run format:check
npm.cmd run check:content
npm.cmd run coverage
git diff --check
```

| Invariant and smallest counterexample | Fault point and independent result |
| --- | --- |
| A leading-zero label names the correct item. Explicit zero and untouched remain distinct | Synthetic Code 128 `00042` identifies Test Bolt. Review displays **0 each**, **Empty shelf** and the separate **Uncounted** second row. The native SQLite test closes and reopens the database after failing a post-save refresh. It reads the same assignment ID, position, annotation, exact quantities and immutable item references with passing SQLite integrity checks |
| A lifecycle change survives ambiguity without a duplicate command | At baseline the file-backed test failed with `Lost commit acknowledgment` after archive committed. Now the verification checks original ID, revision and destination status. A failed verification read offers **Check saved status**. The screen test observes one archive write, two read-only checks and a visible archived summary. The reopened file has exactly one archived assignment, revision 3, one observed row of two and the saved note |
| Item 1,000 is admitted and item 1,001 leaves history recoverable | Seed 999 items, add item 1,000 and place it in an archived draft. The next valid addition reports `catalogLimit`. Exact lookup, the archived draft’s joined SKU/name and a storage count of 1,000 prove no identity loss. The existing v1 upgrade test preserves 100 legacy assignments and 200 lines |
| A late or denied inventory observation cannot supersede a fresher one | The consumer fixture saw source version 4 with 7 on hand, 2 reserved and 5 available at A, then explicit zero at version 5. Older responses, incompatible units, unmapped identifiers, unavailable responses, B-only rows and authorization denial yielded distinct safe result states. Revocation/denial drops the old projection and latches until a verified new scope |
| Connected identity returns only issuer session state to the UI | Tests exercise exact callback and S256 exchange for Google, Azure, Apple and Facebook, cancellation, malformed callbacks, unconfigured providers, `signup_disabled` behavior, rotated refresh, expired grant and offline local logout. Fixtures assert the token/callback exchange and secure-store interface. Real issuer enrollment and grant revocation still need an owner-authorized test |

**Gate results.** `npm.cmd test` passed 25 tests. `npm.cmd run test:ui` passed 12 screen tests. The setup suite initially exceeded its 5-second deadline during the first render on this host. The test now uses the existing durable UI suite’s 20-second budget. The default PATH resolved Node 22.13.1 and failed to load TypeScript directly, so verification used the pinned workspace Node. Typecheck, lint, format, locale content and diff checks passed. Coverage over the existing repository/domain gate was 100% lines, 99.30% branches and 100% functions. The connected fixtures execute under the regular suite. This coverage gate measures the repository and domain only. Expo public configuration with synthetic issuer settings selected the separate native package/scheme and four providers. Preview introspection selected the dev package and blocked network permissions. Connected introspection selected its own native URL scheme and disabled cleartext. The task-owned development server returned `packager-status:running` on `127.0.0.1:5764/status` after `npm.cmd start -- --max-workers 1`. The server was stopped after that check. The docs check rendered Markdown, validated 71 local links and image references, decoded all four captures and parsed three Mermaid diagrams. The lookup, save and archive captures come from the rebuilt preview. The large-type capture retains the earlier synthetic Android witness.

### Isolated PostgreSQL qualification

The approved scope here was schema and recovery verification against a fresh task-owned cluster. The consumer has no PostgreSQL driver or direct database access. The test imported the unmodified producer migration from Git, copied synthetic rows in a repeatable-read snapshot, and restored them into a clean database. Run the harness with Python 3.13, psycopg[binary] 3.3.2 and portable PostgreSQL 18.4 binaries. The rehearsal used the Windows x64 package `@embedded-postgres/windows-x64@18.4.0-beta.17`, archive SHA-256 `21fc0b0fbf2d7aebbf0472cdab2f6741b39b8156a477daef7dbc52becdb7c6ba`. This package and Python client lived under ignored `.local/connected-postgres`.

```powershell
$env:PYTHONPATH = (Resolve-Path '.local/connected-postgres/client').Path
python -u tools/verify-postgres-recovery.py `
  --bin .local/connected-postgres/package/native/bin `
  --producer '../../StockSync/stocksync-backend' `
  --revision b3312d4edb819c597be5a355ac0fc9aaf091e797 `
  --workspace .local/connected-postgres/rehearsal-02 --port 55428
```

Choose a fresh workspace and a free loopback port for each run. The December run used `rehearsal-01`. The extracted SQL SHA-256 was `495376602f5d94cd88dfaac782389a14f19cd8d62dbd4850c6c829e71957675f`. The synthetic source had two locations, one operator, one item, one balance and two movements. A preexisting replay record referenced the receipt movement. All ten tables matched by row count and row-content digest. A second reader independently reconciled 7 on hand, 2 reserved, revision 4, the signed ledger sum of 7 and the receipt movement ID. Restore and reconciliation took 0.775 seconds with no missing seeded records. Two separate connections held different transaction-local scope values concurrently. The A connection saw A, the B connection saw no A row, and the A connection lost scope when its transaction ended. The harness stopped the task-owned cluster after verification. Production grant schema, live TLS/pool behavior and Neon backup/cutover remain owned by StockSync.

### Android rehearsal and packaging

The existing code-3 test-key rehearsal was independently audited using `python -u .local/v7/privacy/audit.py`. It matched the artifact digests in the November 30 evidence. On a dedicated x86-64 API 35 emulator named `StockFlow_API35` (`emulator-5636`, separate ADB port `5058`), the installed base APK matched `02b4bcab03cab5994db8607aefb408f4b249eaffae6cc563df811b0908489c62`. With airplane mode on and Wi-Fi off, the operator created a workspace and catalog, denied camera access, entered `00042` with Android Enter, and saved **0 each** with **Empty shelf**. Force-stop and relaunch returned to the saved next item and showed the preceding observation in Review. Archive retained the zero, note and uncounted row. Evidence is in `.local/dec04-android-witness/release-v3`. The first two attempts were interrupted by a system overlay and keyboard focus lag. The successful rerun waited for each field value and dismissed the keyboard before moving on.

The rebuilt offline preview is `.local/artifacts/StockFlow-Dec05-Offline-Preview-x86_64.apk` (72,169,933 bytes, SHA-256 `7c5059dffc54d67e2125662b82d3bdec8e342c36aacd2599a834004ea1389a39`). It uses `com.localportfolio.stockflow.dev`, version 0.1.0, code 1, minimum API 24 and target API 36. The existing Android debug certificate has SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`. This is an x86-64 preview artifact for emulator testing.

The first manifest audit exposed unused biometrics and install-referrer permissions declared by native dependencies. The final configuration blocks them. `aapt dump badging`, `aapt dump permissions` and `aapt dump xmltree <apk> AndroidManifest.xml` confirmed that the rebuilt offline preview requests Camera and the app-scoped receiver permission, with backup, transfer, cleartext and network access disabled. `apksigner verify --verbose --print-certs` and `zipalign -c -P 16 4` passed. The package embeds its JavaScript bundle and all 23 x86-64 libraries passed static 16 KB ELF segment alignment.

The packaging inputs matched the checkout in `.local/dec04-preview-source`. Expo prebuild's image step took too long in the scratch copy. The final build reused the existing generated bundled-preview Android sources and applied the current `android.blockedPermissions` using Expo config plugins' `AndroidConfig.Permissions.addBlockedPermissions`. The first Gradle attempt needed the public Android Maven dependencies for the new Expo libraries. A later Windows PowerShell wrapper aborted on a compiler note sent to stderr. The verified retry separated stdout and stderr and used the Gradle exit code. With `STOCKFLOW_OFFLINE_PREVIEW=1`, `STOCKFLOW_BUNDLED_DEBUG=1`, JDK 17.0.19 and Gradle 9.4.1, it ran from the scratch Android directory:

```powershell
$stockFlowInit = (Resolve-Path '../tools/windows-cmake.init.gradle').Path
.\gradlew.bat -I "$stockFlowInit" --console=plain --offline --max-workers=1 '-PreactNativeArchitectures=x86_64' :app:assembleDebug
```

The offline walkthrough ran on the preceding preview (SHA-256 `7b9685319d272928d3043d13794e6ee7f9ef57927b91ebfd310531c4d18a9bce`) on the dedicated API 35 emulator with 4 KiB pages. Its installed base APK matched that build. The operator entered two synthetic Code 128 labels while in airplane mode. After denying Camera, Android Enter submitted `00042` and showed Test Bolt and SKU BOLT-01. **Save observation** displayed success for zero and **Empty shelf**. After moving forward, force-stop and relaunch resumed Test Nut as **Uncounted**. Review and archive displayed the original fields. The independent read used an app-private database copy taken with the app stopped and opened with Python SQLite. It verified assignment ID 1, revision 4, cursor 1, archived status, Test Bolt at integer zero with its note, and Test Nut at SQL NULL. `PRAGMA integrity_check` returned `ok`. Evidence and the command harness are under `.local/dec04-android-witness`.

```powershell
python -u .local/dec04-android-witness/check.py .local/artifacts/StockFlow-Dec05-Offline-Preview-x86_64.apk
```

The follow-up on that installation restored the draft to its saved cursor, cancelled a discard, then confirmed discard and reopened the same read-only draft after another restart. With camera permission allowed, the emulator’s virtual-camera startup timed out twice. In the app, **Enter code manually** returned to lookup. Physical camera decoding and keyboard wedge hardware remain field checks.

The final package corrects the Arabic sign-in text after a Windows text-pipe encoding issue. The locale regression checks read the correct Arabic script. Gradle marked the original bundle up to date after the JSON-only change. Running `:app:createBundleDebugJsAndAssets --rerun :app:assembleDebug` explicitly regenerated it, and the Metro source map contained the corrected content. The final package used the same signature and version code. `adb -P 5058 -s emulator-5636 install -r <apk>` preserved the fixture, and the installed hash matched the final artifact. Read-only history again showed **0 each**, **Empty shelf** and **Uncounted**. The two SQLite copies before and after reinstall matched all rows, including assignment 1 at revision 6 and cursor 1. The independent read included the SQLite WAL and shared-memory companion files where present.

### External gates and rollout

| Environment | Status and acceptance owner |
| --- | --- |
| Local integration | Offline count and restore assertions pass with synthetic records. Connected POST controls and live inventory reads remain gated. StockSync owns the required versioned scope, receiving-line, separate count review and durable replay contracts. The 5 → receive 2 → retained 3 lost-reply journey remains pending until the owner contract can be exercised with two authorized readers |
| Hosted staging | Unconfigured. Identity operator and TeamFlow must verify pre-enrollment and stable workforce mapping. StockSync must bring one authorized HTTPS API and prove token checks, current grants, uniform denial/revoked replay, migration/rollback on an isolated copy and verified $0 capacity. Provider fixtures establish client behavior only |
| Play test track | Owner-controlled. Confirm permanent package, version, signing lineage and track access. On a physical ARM64 device test genuine camera labels, configured keyboard wedge Enter suffix, any vendor intent path, permission denial, TalkBack, upgrade/recovery, airplane mode, or each configured OAuth callback for a separately approved connected build |
| Production | Hold rollout until operational ownership, policy and support links, data-loss and restore objectives and distribution approvals are signed off. After posting is introduced, start with a scoped pilot and stop on discrepancy, revocation failure or unexplained movement. Use an authorized forward fix or reconciled replay under the original operation IDs |

[Producer prerequisites, capacity and cutover plan](03-ARCHITECTURE.md#connected-profile-and-producer-gates)

## December 5 connected lookup and offline recovery

| Input | Revision or environment |
| --- | --- |
| StockFlow | Local working tree on `stockflow/count-recovery-and-connected-profile`, reviewed base `a27fb428b45a992f7c78060a3bea9735f64027b1`. `git fetch origin main` and `git merge --no-edit origin/main` found the branch current. `git merge-base --is-ancestor origin/main HEAD` accepted `70de7d9148de2fc134d28ca21d6d92d744e9b46f`. |
| StockSync | Read-only review of published OpenAPI `1.0.0`, prefix `/api/v1`, at `b3312d4edb819c597be5a355ac0fc9aaf091e797`. The owning route uses cookie sessions and fuzzy `search`. The loopback grant and item-mapping routes model the proposed mobile bearer contract. [Read contract and configuration](03-ARCHITECTURE.md#read-only-lookup-contract) |
| Instructions | Universal 2.6.2, 69,680 bytes, SHA-256 `ed3442d9bb56d176ccfb916477bd26950a78598ebdbbe1f8f6766be984136643`. Approved V3, 55,608 bytes, SHA-256 `5c30f26b8a8a03149a268f2c2eab62397a6dac386ae91f839d32a21df18426ac`. |
| Local test environment | Windows PowerShell, workspace Node 24.15.0, npm 11.12.1, Expo 58.0.26, React Native 0.88.1 and Python 3.13 for the SQLite witness. Synthetic business `B`, Store A `store-a`, denied Store B `store-b`, immutable SKU `sku-42`, SKU and barcode `00042`, unit `each`. The common oracle uses a 60-second inclusive limit. Incremental spend was $0. |

```powershell
$env:Path = "$(Resolve-Path '../../.tools/node-v24.15.0-win-x64');$env:Path"
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test --test-name-pattern='day-old' tests/connected.test.ts
npm.cmd run typecheck
npm.cmd test
npm.cmd run test:ui
npm.cmd run lint
npm.cmd run format:check
npm.cmd run check:content
npm.cmd run coverage
git diff --check
```

| Gate | Result |
| --- | --- |
| Smallest reproduced bug | The baseline returned observed availability 5 for a first read dated exactly 24 hours before the injected clock. The same test now returns `stale` and passes. |
| Node | 28 passed. The oracle checks the 60-second boundary, 60 seconds plus one millisecond, future timestamps, claimed availability 99, safe integer arithmetic, explicit zero at revision 5, reordered reads, conflicting quantities, mapping, wrong-site denial and size limits. |
| App entry and UI | 16 passed across three suites. The normal app root signs in, selects the granted site, and withholds 99 before rendering explicit zero. The screen tests observe expiration while visible, revalidation on foreground, a late successful read after revocation, and the second employee’s own stock after logout. The existing durable-save suite emitted a React `VirtualizedList` scheduling warning during the full run. |
| Static and coverage | Typecheck, lint, formatting, locale/interpolation validation and diff check passed. Existing offline repository/domain coverage was 100% lines and functions, 99.30% branches. Separate connected Node coverage measured 95.72% lines, 82.16% branches and 91.30% functions over the imported adapters. Connected UI-only instrumentation measured 90.95% lines, 81.09% statements, 73.43% branches and 88.78% functions. Branch coverage remains below the repository target in these runs. |
| Product docs | Rendered all three changed Markdown files locally, checked 91 relative links and images including heading fragments, and parsed three Mermaid diagrams. Inspected the installed screenshot at the README’s 280-pixel width. |
| Offline Android and SQLite | On disposable API 35 x86-64 `StockFlow_Contract_API35`, `emulator-5650`, ADB server 5061, reran the reviewed bundled offline preview with airplane mode on and Wi-Fi off. Installed SHA-256 `7c5059dffc54d67e2125662b82d3bdec8e342c36aacd2599a834004ea1389a39`. Manual Enter after camera denial recognized `00042`. After force-stop and relaunch, the native app recovered Test Nut as **Uncounted** and Test Bolt as **0 each** with **Empty shelf**. A separate Python SQLite connection verified the archived assignment `(1, 4, 1)`, SQL integer `0`, SQL `NULL` on the second line and `PRAGMA integrity_check=ok`. The new source also passes the real-file reopen test under Node. |

### Local HTTPS contract

Run the synthetic service on a free local port with a disposable TLS certificate for `127.0.0.1`. The script records route and HTTP status. Its synthetic accounts and faults stay in memory.

```powershell
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON tools/stocksync-contract.ts <certificate.pem> <key.pem> 5864
& "$env:ANDROID_HOME/platform-tools/adb.exe" -P 5061 -s emulator-5650 reverse tcp:5864 tcp:5864
```

An independent Python HTTPS reader verified PKCE challenge binding, the scoped grants and exact mapping, revision 4 with 7 on hand, 2 reserved and 5 available, denial for Store B, loss of both item and balance reads on grant withdrawal, and loss of access after logout.

### Installed connected Android witness

The bundled x86-64 debug APK is `.local/artifacts/StockFlow-Dec05-Connected-Contract-x86_64.apk` (70,426,918 bytes). The built and installed bytes both measured SHA-256 `7ba321a6d3ee4cb35351fabc56549b163ff1a9ede98e9eecbb9d4c03c45de4f3`. The disposable package is `com.localportfolio.stockflow.contract.connected`, code 1, min API 24, target API 36. Its scratch Android template reports version name `1.0`. APK v2 verification and `zipalign -c -P 16 4` passed. The Android debug signing certificate SHA-256 was `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`. The manifest includes Camera, Internet, network-state and local-network permissions plus the app-scoped receiver permission. This is the contract fixture for the emulator.

The Windows Expo prebuild stopped progressing during native generation. The scratch build reused the generated Android template and the reviewed preview resources, set the disposable package and exact callback filter, embedded the bundle and installed a debug-only network security resource that trusts the fixture certificate for `127.0.0.1`. Cleartext stayed disabled. The certificate private key stayed with the local fixture. From the scratch Android directory, with JDK 17.0.19, Gradle 9.4.1, the connected profile flags and the 60-second limit:

```powershell
./gradlew.bat -I ../tools/windows-cmake.init.gradle --console=plain --offline --max-workers=2 '-PreactNativeArchitectures=x86_64' :app:assembleDebug
& "$env:ANDROID_HOME/platform-tools/adb.exe" -P 5061 -s emulator-5650 install -r <apk>
& "$env:ANDROID_HOME/platform-tools/adb.exe" -P 5061 -s emulator-5650 forward tcp:5865 localabstract:chrome_devtools_remote
```

On the API 35 emulator, **Sign in with Google** opened the system browser and generated a PKCE authorization URL. Chrome rejected the disposable certificate. The witness read the same authorization URL from the dedicated Chrome session, completed the HTTPS request using the fixture certificate as the trust anchor, and delivered its exact callback using `adb shell am start -a android.intent.action.VIEW -d <callback>`. The installed app exchanged the code with the fixture over verified HTTPS, then called grants, item mapping and inventory. This exercised the installed deep-link and token exchange path. The external provider/browser round trip remains a field check.

For barcode `00042`, the installed app withheld a first observation aged 24 hours, availability `99`, a missing row and a `503` outage. After recovery, Store A showed revision 4 and 7 on hand, 2 reserved and 5 available with the original barcode and timestamp. Revision 5 showed explicit zero. **Check site access** cleared the quantities after the fixture revoked A. **Sign out on this device** returned to the provider screen, and the fixture recorded a successful logout. [Installed lookup capture](../README.md#check-stock-at-a-site)

### Enablement owners

| Environment | Gate |
| --- | --- |
| Hosted staging | StockSync must publish and qualify current grants and exact mapping for the mobile bearer scope. Run all three routes with an enrolled subject, check `00042` and the observation timestamp at A, verify uniform denial at B and after revoking A, then repeat from both consumers with the same registered age limit. The identity operator and TeamFlow own pre-enrollment and stable subject-to-staff binding. |
| Play test track | The product owner controls permanent identity, signing and track access. Physical Android and iOS checks remain open. |
| Production | Keep receiving and posting gated until StockSync qualifies durable receipts, idempotent replay, separate count approval and recovery on the production storage engine. |
