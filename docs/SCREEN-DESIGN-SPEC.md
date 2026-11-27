# StockFlow screen design

**Proposed** · Plan for the receiver and associate working one-handed, and the supervisor comparing assignments, expected lines and exceptions at a counter.

## References and layout decision

Reviewed November 24, 2026. The references inform behavior and adaptation. StockFlow would use original imagery and iconography, with no reference assets or screens copied.

| Reference | Pattern and application | Accessibility and interaction cost |
| --- | --- | --- |
| [Android adaptive layouts](https://developer.android.com/design/ui/mobile/guides/layout-and-content/adapt-layout) | Reflow a handheld stack into list/detail as current window width allows | Keep focus and list position on resize. Limit extra panes and mount camera only when needed |
| [Apple accessibility guidance](https://developer.apple.com/design/human-interface-guidelines/accessibility.md) | Scalable type, clearly separated controls and text labels | Verify VoiceOver order, default 44 pt targets, 200% text and concise announcements |
| [Zebra DataWedge keystroke output](https://techdocs.zebra.com/datawedge/latest/guide/output/keystroke/) | One focused input and configured terminator for a wedge profile | Treat Enter as lookup only, preserve leading zeros, handle keyboard transitions, and verify hardware behavior separately |

**Chosen layout** · A focused scan station with product identity followed by the quantity action, persistent location/status and a path back to Work. This keeps the active task in reach on a 320-unit handheld and gives each action a stable focus target. **Compared layout** · A list-first workspace gives supervisors faster document comparison but places routine scans inside a detail flow. Use that arrangement on wider work, receiving and review screens.

Use system type and tabular numerals. Product names start at 20 logical units and quantity at 28. Use the 4/8/12/16/24/32 spacing grid with 16-unit insets and 12-unit form gaps. Minimum intended hit areas are 48 dp on Android and 44 pt on iOS. Light uses `#F3F8FA` background, `#102A43` ink and `#075985` action. Dark uses `#101C24` surface, `#E8F4FA` text and `#83CEF7` action. Use white on the light-theme filled action and dark surface ink on the dark-theme filled action. Amber exceptions and every state include readable text.

## Navigation and interaction

```mermaid
flowchart TD
  Start["Set up local workspace or sign in"] --> Scope["Choose authorized location"]
  Scope --> Scan["Scan and item"]
  Scope --> Work["Work and assignments"]
  Work --> Count["Count session"]
  Work --> Receive["Receiving document and line"]
  Work --> Review["Supervisor review"]
  Scope --> Queue["Queue, ledger and settings"]
```

Native stack navigation keeps Back and focus predictable on both platforms. Associates start in Scan or resume assigned work. Supervisors start in Work with explicit location selection. Tablet direct selection updates the detail pane and preserves list position. Dialog rejection restores focus and entered values. Confirm discard or a scope switch with unsent edits. A permission change exits protected details and cancels in-flight reads. Proposed deep links allowlist typed routes and re-check membership/object scope on open.

### Annotated handheld frames

Bracketed rows follow reading order. Each screen inherits a safe-area header and text status. Sticky quantity/confirm controls become inline at high text scale or a shallow keyboard viewport. Secondary actions wrap onto distinct rows.

| Screen | 320-unit frame and components | Input, binding and success | States and recovery |
| --- | --- | --- | --- |
| A1 Workspace, sign-in and location | `[Access mode] [Setup / Sign in] [Location list] [Continue]` | Local name/location form or connected auth adapter and `GET /workspaces`. Display save/errors near the first invalid field | Empty location → authorized setup. Loading disables duplicate submit. No grant → safe sign-out or return. Offline connected lock shows recovery |
| A2 Work | `[Location and status] [Assigned counts] [Open receiving] [Review]` | Role-scoped assignment list. Open the selected work using its stable ID. Admin-only setup links derive from permissions | Empty manager view offers relevant create/import action. Offline renders the scoped cached work and its age. Refresh preserves list focus |
| A3 Scan and item | `[SKU or barcode field] [Look up] [Use camera] [Item name, unit, source] [Next action]` | Text keyboard preserves barcode and SKU characters. Exact lookup, then explicit choices. Current authorized balance appears only when supplied by the server | Manual stays available after camera denial or mount failure. Unknown presents re-entry. Ambiguity prompts selection. Offline displays stale/unknown evidence. Back returns to input |
| A4 Count session | `[Progress] [Item and bin] [Observed each − number +] [Note] [Save observation] [Review count]` | Nonnegative integer, 0 accepted, blank uncounted. Add unit to the accessible control name. Save observation and cursor together. Connected review freezes an explicit line summary | Omit baseline/expected quantities for blind count. Draft remains visible after restart. Stale baseline retains the observation. Mark local saved, pending and submitted separately |
| A5 Receiving | `[Document] [Expected / Posted / Remaining] [Scan or select line] [Quantity each] [Confirm receipt]` | Confirm the selected exact line, positive integer and declared unit. Bind to the versioned receipt command. Show movement ID only on commit/replay | Empty or denied document opens no write. Invalid/overage preserves input and shows reason. Timeout offers Check outcome. Refetch on line conflict and require confirmation of a new intent |
| A6 Discrepancies and adjustments | `[Observed / Baseline] [Movement history] [Resolution] [Reason] [Review decision]` | Supervisor compares versions and documented signed delta. Recount, reject or approve in explicit steps. Show reviewed revision and resulting movement where applicable | Missing evidence or self-approval blocks action. Stale review refreshes history and requires explicit confirmation again. Offline view shows captured evidence without committing |
| A7 Queue, ledger and settings | `[Status filter] [Operation and age] [Check outcome / Retry] [Movement details] [Handover]` | Queue rows show Saved on device, Pending, Sending, Confirmed, Needs review or Denied. Retry reuses the frozen key. Ledger lists cursor pages. Movement details require a grant | No queue shows an empty explanation. Denial hides scoped details and protects unresolved work. Resolved rows can be cleared after verification. Settings exposes theme, camera permission and scope handover |

### Wider frames

| Window | Proposed layout |
| --- | --- |
| Below 600 units | One column. Place scan and quantity above the keyboard. Bring invalid input into view and focus it in reading order |
| 600–839 units | Add a navigation rail if available height and scaled labels permit. Keep scanning and form fields in one content pane |
| 840+ units | Work, Receiving and Review show a stable document/assignment list beside detail. Scan retains a single input focus and a bounded identity pane. When keyboard, rotation or scaling constrains the view, restore one pane and preserve active context |

## Scanner and accessibility behavior

Enable the camera after explicit action and permission. Mount one preview only while the scanner route is focused and the app is foregrounded. Lock the current scan intent synchronously on the first accepted frame and unmount the preview. Resume on explicit rescan. Do not apply a global same-code time window that swallows intentional repeats. Wedge input consumes the configured terminator once and performs lookup only. Text confirms accepted identity and intent. Haptics are optional. Camera images and raw scans stay out of logs and exports. [Expo Camera](https://docs.expo.dev/versions/v58.0.0/sdk/camera/)

Use platform headings, button/field roles, accessible descriptions and a single announcement per accepted result or failure. Keep labels beside controls, honor reduced motion, support RTL and avoid state communicated through color alone. Test TalkBack, VoiceOver, light/dark contrast, text scaling, hardware tab order, switch control where available, soft keyboard, rotation and eviction. Measure local acknowledgment separately from camera decode, network lookup and posting. The proposed local feedback target is p95 ≤ 200 ms over 100 deliberate scans with zero unintended duplicate intents. [Device matrix](DEVICE-COMPATIBILITY.md)
