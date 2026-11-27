# StockFlow onboarding

Use owner-entered synthetic records for the local preview. A shared retail rollout requires explicit authorization for the records, staff accounts, location and data lifecycle.

## First local workspace

1. Start with an empty install and create one local workspace and location. The screen identifies this as a device-local workspace.
2. Open **Catalog → Add item** and enter a synthetic name, a unique SKU and a barcode such as `001204100007`. Choose the known format or use Unspecified. The app validates the declared format and checks for duplicate SKUs and barcode-format pairs.
3. Use **Scan & look up** to verify the stored code. The first slice supports manual item creation. The proposed CSV preview and transactional batch import are described in the data contract.
4. Open a locally created count assignment, observe one SKU, save an explicit zero with a note, and close and reopen the app. Confirm the same record and cursor. A second uncounted row remains blank. The UI shows Saved on device and explains the scope of the successful save.
5. Resolve pending local work before handing over the device. The local preview stores the only copy on this device. Platform-level clearing or uninstalling the app can remove it. A future approved export would include observation provenance and timestamps.

## First shared receiving

1. An approved operator starts the isolated StockSync instance with a new synthetic DB and creates the first owner through single-use audited bootstrap. The owner defines one location, an associate and a supervisor with distinct permissions.
2. Preview and commit authorized mappings. In the approved connected model, a CommerceHub product reference must map to exactly one permitted SKU variant at the location. Opening stock is created through a recorded opening movement. Audit joins the actor, location and source reference.
3. A supervisor creates receiving advice for five units from a business-authorized supplier reference, stable line ID and expected date. Integrated mode would reference its canonical purchasing document. The advice does not send a purchase order.
4. An associate at that location looks up the SKU and confirms two each. Exercise an interrupted response and service restart. Reauthenticate, check the original operation and verify one movement ID, two received and three outstanding. Use a second authorized session to read the same balance and document after restart.
5. Check attempted access from a different location and malformed unit/overage behavior. Confirm no change to balance and no extra movement. Run a denial using an operator without a stock grant, including a scoped administrator.

The handset keeps scoped snapshots and pending work in private SQLite. Authoritative receipt, movement, location balance and audit data live in StockSync. Secure locally stored data, exports and backups according to an approved policy before using sensitive records.

For a future migration, export versioned IDs and provenance, preview unmapped or duplicate records, reconcile quantities and ledger totals, freeze legacy writes, verify reads from authorized clients, then cut over one writer. Recheck the full mapping and permission scope before reopening. [Data contracts and migration](04-DATA-AND-API-CONTRACTS.md#migration-and-recovery)
