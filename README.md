# StockFlow Mobile

StockFlow helps a store or warehouse counter check a shelf label and save what is physically there. Use it to identify the right SKU, record an empty shelf and pick up the same count after a break. The offline app works in airplane mode on one device.

## Count a shelf

1. On a test installation, create a workspace called **Test Supplies** and a location called **Aisle 3**.
2. In **Catalog → Add item**, save **Test Bolt**, SKU `BOLT-01`, barcode `00042`, format **Code 128**. Add **Test Nut**, SKU `NUT-01`, with a different barcode. Check the original label before saving because catalog identities remain fixed for count history.
3. On **Scan & look up**, type `00042` and tap **Look up**. Confirm **Test Bolt** and the SKU before counting. To use a camera, open **Use camera** and allow access. **Enter code manually** returns to lookup after denial. For multiple matches, choose the item by its name and SKU.
4. Open **Work → New count** and select Bolt, then Nut. Start the count. On Bolt, enter **0**, add **Empty shelf**, and tap **Save observation**. Wait for **Observation saved on this device**. Tap **Next item** and leave Nut blank.
5. Close and reopen StockFlow. In **Work**, the same draft shows **1 of 2 counted**. **Resume count** opens Nut. **Review draft** shows Bolt’s saved **0 each** and **Empty shelf** note alongside Nut’s **Uncounted** row.
6. Use **Archive draft** to free an active slot. From **Work → Archived drafts** you can view the observations and restore the draft if a slot is available. **Discard draft** asks for confirmation and retains a read-only record under **Discarded drafts**.

**Uncounted** means the operator has yet to observe that line. **0 each** records a checked shelf with no units. An **on-hand balance** is the shared inventory ledger’s current figure, maintained by StockSync. StockFlow’s offline observations stay on the device.

## What to look for on screen

| Identify the shelf label | Confirm the save |
| --- | --- |
| <img src="docs/evidence/barcode-lookup.png" alt="Lookup shows Test Bolt, SKU BOLT-01 and the complete leading-zero barcode" width="280"> | <img src="docs/evidence/saved-observation.png" alt="Count editor shows one of two counted, saved quantity zero and the Empty shelf note" width="280"> |
| Compare the returned SKU and full barcode with the label before entering a quantity. | The save banner confirms the zero and note are on the device. The progress count is one because the second line is still blank. |

| Recover a draft | Check the label in large type |
| --- | --- |
| <img src="docs/evidence/recovered-count.png" alt="Archived count shows Restore draft, Test Bolt at zero with its note, and Test Nut as Uncounted" width="280"> | <img src="docs/evidence/compact-dark-lookup.png" alt="Large-type dark-mode lookup shows the item name, SKU and full barcode" width="280"> |
| Review what was observed before choosing whether to restore this archived draft. | Check the SKU and leading zeros when larger text wraps the barcode onto its own line. |

## Device, data and services

- The installed **offline package** opens a private SQLite file and checks its schema at startup. The device operator owns the catalog, counts and history. Camera processing, lookup, drafts and review run on the handset. There is no required service or server health URL. Open **Scan & look up** in airplane mode and reopen a saved draft to check that the installation is working.
- The catalog holds 1,000 items and Work holds 100 active drafts. The device retains archived and discarded history. Clearing app storage or uninstalling removes the local records. The offline package excludes Android backup and transfer. Keep the installation to retain your work.
- In a **development client**, the developer runs Metro on loopback port `5764`. The handset connects via ADB reverse. This serves JavaScript during development. It has no inventory data.

## Check stock at a site

Open **StockFlow Connected** and sign in with your enrolled account. Choose an authorized site if you have more than one. Enter the exact SKU or barcode, including leading zeros, and tap **Look up**. Check the site, item, quantity in eaches, StockSync revision and observation time. Use **Sign out on this device** before handing it to another employee.

<img src="docs/evidence/connected-stock-lookup.png" alt="StockFlow Connected on Android shows Store A, barcode 00042, 5 each available, 7 on hand, 2 reserved, StockSync revision 4 and the observation time" width="280">

StockSync owns the site grants, item mapping and shared balances. A fresh observation shows on-hand, reserved and available quantities. An explicit **0 each available** comes from a verified stock row. A missing row, expired observation, outage or removed grant replaces the quantities with a status message. Blind counts belong in the separate offline app and remain available in airplane mode.

The Android capture uses a local synthetic service. Live use requires StockSync to qualify the bearer-token routes, current grants and observation semantics. Receiving and shared stock posting require separate StockSync commands and durable receipts. [Connected setup and producer checks](docs/03-ARCHITECTURE.md#connected-profile-and-producer-gates)

## Run an Android development build

Use Node 24.15.0, npm 11.12.1, JDK 17 and the Android SDK. Set `ANDROID_HOME` to the SDK. Check that port `5764` is free and use a dedicated Android emulator or synthetic test phone. Leave the offline-store, bundled-preview and connected profile flags unset for Metro development. If you switch profiles, preserve native changes and generate into a clean project copy.

```powershell
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:EXPO_NO_TELEMETRY = '1'
node ../../scripts/check-ports.mjs 5764
npm.cmd ci
npm.cmd run prebuild:android
$stockFlowInit = (Resolve-Path 'tools/windows-cmake.init.gradle').Path
Push-Location android
.\gradlew.bat -I "$stockFlowInit" '-PreactNativeArchitectures=x86_64' :app:assembleDebug
Pop-Location
& "$env:ANDROID_HOME/platform-tools/adb.exe" -s <serial> install -r android/app/build/outputs/apk/debug/app-debug.apk
& "$env:ANDROID_HOME/platform-tools/adb.exe" -s <serial> reverse tcp:5764 tcp:5764
npm.cmd start
```

Use the serial shown by ADB in place of `<serial>`. Open the development client and connect to `http://127.0.0.1:5764`. The development readiness check is `Invoke-RestMethod http://127.0.0.1:5764/status`, which should return `packager-status:running`. For a build that launches without Metro, follow the [bundled Android preview runbook](docs/RELEASE-EVIDENCE.md#local-preview-build-on-windows) using `STOCKFLOW_OFFLINE_PREVIEW=1` and `STOCKFLOW_BUNDLED_DEBUG=1`. Native iOS build and scanner verification require Xcode and an authorized iPhone. [Device compatibility](docs/DEVICE-COMPATIBILITY.md)

```powershell
npm.cmd test
npm.cmd run test:ui
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run format:check
npm.cmd run check:content
npm.cmd run coverage
```

[Architecture and code walkthrough](docs/03-ARCHITECTURE.md) · [Data contracts](docs/04-DATA-AND-API-CONTRACTS.md) · [Verification and release evidence](docs/RELEASE-EVIDENCE.md)
