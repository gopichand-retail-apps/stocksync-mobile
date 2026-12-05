# StockFlow infrastructure and cost

**Reviewed November 24, 2026** · Incremental budget **$0**. Local development uses existing hardware, disk and toolchains. No provider allocation was made.

| Resource | Proposed use | Limits, billing and fallback |
| --- | --- | --- |
| Existing Windows host and Android SDK | Local Node/npm, Gradle, emulator and native APK builds | No incremental service budget. Use local cache or public package registry only for dependencies. Missing Mac/device gates stay pending. [Expo local builds](https://docs.expo.dev/develop/development-builds/introduction/) |
| Expo SDK and SQLite | On-device UI, scanner and private documents | No account or cloud-build requirement in this design. Confirm installed package versions and notices before packaging. SQLite engine public-domain notice and Expo license tracked separately. [Expo license](https://github.com/expo/expo/blob/main/LICENSE) · [SQLite copyright](https://sqlite.org/copyright.html) |
| StockSync PGlite | Isolated single-host writer if approved | Fresh owned directory, single process, test memory mode plus disposable disk for restart scenarios. Local protected backup subject to owner policy. Measure CPU/disk before discussing any change. [PGlite](https://pglite.dev/docs/) |
| Azure, Oracle, Vercel, Supabase, Neon, Gemini, Expo cloud build, paid scanner and monitoring | Disabled in proposed scope | Allocated capacity zero. Eligibility, current account quotas, shared consumption, overage controls and billing were not verified. Local operation or explicit feature unavailability is the fallback |
| Apple/Google distribution | Deferred owner decision | Review distribution channel, signing access, eligibility and any fee before activation. No account enrollment or publishing in Stage A. [Apple developer account](https://developer.apple.com/help/account/basics/about-your-developer-account) · [Android distribution guidance](https://developer.android.com/developer-verification/guides/limited-distribution) |

Use workspace Node 24.15.0, npm 11.12.1 and the existing Android SDK. StockFlow uses loopback Metro port 5764 and OrderFlow uses 5762. Probe 5764 before binding, install the StockFlow development client, and start Metro with `npm.cmd start`. Use a dedicated emulator and disposable SQLite file for upgrade and restart verification. The bundled offline preview requires no Metro or API and has an incremental hosted cost of $0. A StockSync test instance would require separately approved ports and an isolated data directory. [Expo CLI](https://docs.expo.dev/more/expo-cli/)

Before any remote activation, record provider/billing owner, allowed commercial use, quota by service dimension, existing consumption, reserved headroom, enforceable no-overage behavior and migration trigger. Unknown capacity means zero. If later approved, enforce server-side admission and stop dispatch before quota exhaustion. Preserve local pending work. Billing alerts alone do not enforce a hard limit.
