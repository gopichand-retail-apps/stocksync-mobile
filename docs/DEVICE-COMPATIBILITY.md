# StockFlow device compatibility

| Target | Proposed support and evidence needed | Status |
| --- | --- | --- |
| Development Android emulator | x86_64 API 35 with synthetic data, compact and standard handheld configurations, large text, rotation, software keyboard and restart | Preview installed on `StockFlow_API35`, Pixel 6 profile. Standard workflow ran at 1080 × 2400 px and 420 dpi. The 320 dp dark scan workflow passed with OS font scale 2.0. [Observed workflow](RELEASE-EVIDENCE.md#november-26-local-preview-evidence) |
| Owner Android phone | Eligible Android 7+ per Expo SDK 58. Record exact API, model, ABI, screen, camera, permission and installed artifact | Device availability and field behavior pending |
| Rugged or wedge handheld | Exact manual/key output, suffix, focus, leading zeros, rapid repeated scans, keyboard behavior, 100-scan workload | Device and wedge profile pending. Vendor intent conditional on separate authorization and hardware |
| Android tablet | Expanded list/detail, split-screen, English/RTL and large text. Verify resized compact layout and keyboard | Device build and adaptive QA pending |
| iPhone and iPad | iOS/iPadOS 16.4+ per Expo SDK 58, Xcode 26.4+ project build, simulator layout, physical camera and VoiceOver | Windows host. Compatible Mac and eligible Apple devices pending |

The SDK matrix lists Android compile SDK 37 and target SDK 36. The selected image and target settings also need package and runtime validation. OS minimum alone establishes neither camera support nor a tested device. [Expo SDK compatibility](https://docs.expo.dev/versions/v58.0.0/)

Record input method separately. Each row needs exact device/build, screen and keyboard state, OS permission, conditions and observed result.

| Method | Proposed repeatable check | Status |
| --- | --- | --- |
| Manual | Type a leading-zero code, select an ambiguous match, deny camera and repeat, interrupt and restore correct focus | Leading-zero lookup, stripped-zero miss, camera denial and explicit ambiguous selection passed in the offline Android upgrade witness. [November 28 evidence](RELEASE-EVIDENCE.md#november-28-draft-lifecycle-and-field-checks) |
| Camera | One accepted result from repeated frames, new intent on explicit rescan, background/unmount, glare and known/unknown symbologies using authorized printed labels | Synthetic QR decode passed on the November 27 preview. The November 28 candidate hit an emulator camera startup timeout. Physical imaging, glare and repeated-scan profiling remain pending |
| Keyboard wedge | Configured CR, LF or CRLF, duplicate suffix behavior, focus recovery and two intentional same-code scans | Simulated Enter lookup passed. CR/LF and bounds logic passed in unit tests. Physical wedge behavior remains pending |
| Vendor intent / SDK | Validate device/app scope, delivery format/symbology and paused scanner lifecycle on the approved physical device | Out of first slice |

For packaged verification also test low memory, low battery, process recreation, denied/limited permissions, airplane mode, Wi-Fi loss/reconnect, app-switch privacy, pending-work handover, logout and upgrade. Record p50/p95 local acknowledgment, camera decode, catalog lookup and posting separately. See the [design budgets](SCREEN-DESIGN-SPEC.md#scanner-and-accessibility-behavior) and [release evidence](RELEASE-EVIDENCE.md).
