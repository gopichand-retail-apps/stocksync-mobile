"""Exercise the offline preview on the dedicated API 35 test emulator."""

import argparse
import os
import re
import subprocess
import time
from pathlib import Path
from xml.etree import ElementTree

PACKAGE = "com.localportfolio.stockflow.dev"
ADB = Path(os.environ.get("ANDROID_HOME", "")) / "platform-tools" / "adb.exe"


class Emulator:
    def __init__(self, serial, evidence, adb_port):
        self.serial = serial
        self.adb_port = str(adb_port)
        self.evidence = evidence
        self.evidence.mkdir(parents=True, exist_ok=True)
        if self.read("emu", "avd", "name").splitlines()[0].strip() != "StockFlow_API35":
            raise RuntimeError("Use the dedicated StockFlow_API35 emulator")
        resolution = self.read("shell", "wm", "size")
        self.width, self.height = map(int, re.findall(r"(\d+)x(\d+)", resolution)[-1])

    def call(self, *args):
        return subprocess.run(
            [str(ADB), "-P", self.adb_port, "-s", self.serial, *args],
            check=True, capture_output=True, timeout=30,
        ).stdout

    def read(self, *args):
        return self.call(*args).decode("utf-8", errors="replace")

    def hierarchy(self):
        self.call("shell", "uiautomator", "dump", "/sdcard/stockflow-witness.xml")
        markup = self.call("exec-out", "cat", "/sdcard/stockflow-witness.xml")
        return list(ElementTree.fromstring(markup).iter("node"))

    def find(self, *labels, scroll=False, editable=False, timeout=30):
        deadline = time.monotonic() + timeout
        scrolls = 0
        while time.monotonic() < deadline:
            for node in self.hierarchy():
                if editable and node.get("class") != "android.widget.EditText":
                    continue
                if node.get("text") in labels or node.get("content-desc") in labels:
                    coords = [int(value) for value in re.findall(r"\d+", node.get("bounds", ""))]
                    if len(coords) == 4 and coords[0] < coords[2] and coords[1] < coords[3]:
                        return coords
            if scroll and scrolls < 8:
                center = str(self.width // 2)
                upper, lower = str(self.height // 4), str(self.height // 2)
                start, end = (upper, lower) if 3 <= scrolls < 6 else (lower, upper)
                self.call("shell", "input", "swipe", center, start, center, end, "350")
                scrolls += 1
        self.screenshot("witness-failure")
        raise AssertionError(f"Missing visible label: {labels}")

    def tap(self, *labels, scroll=False, editable=False):
        left, top, right, bottom = self.find(*labels, scroll=scroll, editable=editable)
        self.call("shell", "input", "tap", str((left + right) // 2), str((top + bottom) // 2))

    def field(self, label, value):
        self.tap(label, scroll=True, editable=True)
        self.call("shell", "input", "text", value.replace(" ", "%s"))

    def key(self, code):
        self.call("shell", "input", "keyevent", str(code))

    def screenshot(self, name):
        (self.evidence / f"{name}.png").write_bytes(self.call("exec-out", "screencap", "-p"))

    def launch(self):
        self.call("shell", "am", "start", "-W", "-n", f"{PACKAGE}/.MainActivity")


def setup(device):
    device.find("Set up your workspace")
    device.tap("Create workspace")
    device.find("Enter a name from 1 to 64 characters.", scroll=True)
    device.field("Workspace name", "Test Supplies")
    device.field("Location name", "Aisle 3")
    device.key(4)
    device.tap("Create workspace", scroll=True)
    device.find("Scan & look up")


def add_item(device, name, sku, barcode):
    device.tap("Add item")
    device.field("Item name", name)
    device.field("SKU", sku)
    device.field("Barcode", barcode)
    device.key(4)
    device.tap("Save item", scroll=True)
    device.find("Item saved on this device.")


def catalog(device):
    device.tap("Catalog")
    add_item(device, "Test Bolt", "BOLT-01", "001204100007")
    add_item(device, "Test Nut", "NUT-01", "00000023")
    device.key(4)
    device.find("Scan & look up")


def lookup(device, ambiguous=False):
    device.tap("Use camera")
    device.tap("Use camera")
    device.tap("Don’t allow", "Don't allow", "Deny")
    device.tap("Enter code manually")
    device.field("Barcode, SKU or item name", "1204100007")
    device.key(4)
    device.tap("Look up")
    device.find("No matching item", scroll=True)
    device.tap("Barcode, SKU or item name", scroll=True, editable=True)
    device.key(123)
    device.call("shell", "input", "keyevent", *("67" for _ in range(10)))
    device.call("shell", "input", "text", "001204100007")
    device.key(4)
    device.tap("Look up")
    if ambiguous:
        device.find("Choose an item", scroll=True)
        device.find("Test Bolt · BOLT-01", scroll=True)
        device.find("Test Nut · NUT-01", scroll=True)
        assert all(node.get("text") != "Item found" for node in device.hierarchy())
        device.tap("Test Bolt · BOLT-01", scroll=True)
    device.find("Item found", scroll=True)
    device.find("Barcode 001204100007")
    device.screenshot("barcode-lookup")


def camera_lookup(device):
    device.call("shell", "am", "force-stop", PACKAGE)
    device.launch()
    device.tap("Use camera")
    device.tap("Use camera")
    device.tap("While using the app", "Only this time", "Allow")
    device.find("Item found", scroll=True)
    device.find("Barcode 001204100007")
    device.screenshot("camera-lookup")


def observation(device):
    device.tap("Work")
    device.tap("New count")
    device.tap("Test Bolt · BOLT-01")
    device.tap("Test Nut · NUT-01")
    device.tap("Start count")
    device.find("Test Bolt")
    save_and_reopen_count(device)


def save_and_reopen_count(device):
    device.field("Observed quantity (each)", "0")
    device.key(4)
    device.field("Note (optional)", "Empty shelf")
    device.key(4)
    device.tap("Save observation", scroll=True)
    device.find("Observation saved on this device.", scroll=True)
    device.screenshot("saved-observation")
    device.tap("Next item", scroll=True)
    device.find("Test Nut")
    device.call("shell", "am", "force-stop", PACKAGE)
    device.launch()
    device.tap("Work")
    device.find("1 of 2 counted")
    device.tap("Resume count")
    device.find("Test Nut")
    device.find("Uncounted")
    device.tap("Review draft", scroll=True)
    device.find("Count summary")
    device.find("0 each")
    device.find("Empty shelf")
    device.find("Uncounted")
    device.screenshot("recovered-count")


def restart(device):
    device.call("shell", "am", "force-stop", PACKAGE)
    device.launch()
    device.find("Scan & look up")


def create_count(device):
    device.tap("New count", scroll=True)
    device.tap("Test Bolt · BOLT-01")
    device.tap("Start count")


def lifecycle_upgrade(device, baseline, candidate, fixture):
    # Only the dedicated disposable StockFlow preview emulator reaches this path.
    device.call("install", "-r", str(baseline))
    device.call("shell", "pm", "clear", PACKAGE)
    device.call("push", str(fixture), "/data/local/tmp/stockflow-v1.sqlite")
    device.call("shell", "run-as", PACKAGE, "mkdir", "-p", "files/SQLite")
    device.call(
        "shell", "run-as", PACKAGE, "cp", "/data/local/tmp/stockflow-v1.sqlite", "files/SQLite/stockflow.sqlite"
    )
    device.call("shell", "rm", "/data/local/tmp/stockflow-v1.sqlite")
    device.launch()
    device.find("Scan & look up")
    device.tap("Work")
    device.find("Count 100", scroll=True)
    create_count(device)
    device.find("This workspace has reached its count draft limit.")
    print("The v1 APK rejected draft 101 at 100 saved drafts", flush=True)

    device.call("shell", "am", "force-stop", PACKAGE)
    device.call("install", "-r", str(candidate))
    device.launch()
    device.find("Scan & look up")
    lookup(device, ambiguous=True)
    print("Camera denial and manual exact, stripped-zero and ambiguous lookup passed", flush=True)

    device.tap("Work", scroll=True)
    limit = "All 100 active count slots are in use. Archive a draft to free a slot."
    device.find(limit, scroll=True)
    device.find("Count 100", scroll=True)
    device.tap("Review draft", scroll=True)
    device.tap("Archive draft", scroll=True)
    device.find("This draft is archived. Restore it to resume counting from the saved item.")
    device.tap("Back to work", scroll=True)
    create_count(device)
    device.find("Test Bolt", scroll=True)
    device.field("Observed quantity (each)", "4")
    device.key(4)
    device.tap("Save observation", scroll=True)
    device.find("Observation saved on this device.", scroll=True)

    restart(device)
    device.tap("Work")
    device.find("Count 101", scroll=True)
    device.find("1 of 1 counted", scroll=True)
    device.tap("Archived drafts", scroll=True)
    device.find("Count 100", scroll=True)
    device.tap("View draft", scroll=True)
    device.find("0 each", scroll=True)
    device.find("Empty shelf", scroll=True)
    device.find("Uncounted", scroll=True)
    device.screenshot("archived-v1-draft")
    device.tap("Restore draft", scroll=True)
    device.find(limit, scroll=True)
    print("Archive/extend/restart preserved legacy zero, note, untouched line and new draft", flush=True)

    verify_discard_and_restore(device)


def verify_discard_and_restore(device):
    device.tap("Back to work", scroll=True)
    device.tap("Active drafts", scroll=True)
    device.find("Count 101", scroll=True)
    device.tap("Review draft", scroll=True)
    device.find("4 each", scroll=True)
    device.tap("Discard draft", scroll=True)
    device.tap("CANCEL", "Cancel")
    device.find("4 each", scroll=True)
    device.tap("Discard draft", scroll=True)
    device.tap("DISCARD DRAFT")
    device.find("This draft was discarded. Its saved observations are read-only.")
    device.tap("Back to work", scroll=True)
    device.tap("Archived drafts", scroll=True)
    device.tap("View draft", scroll=True)
    device.tap("Restore draft", scroll=True)
    device.find("Test Nut", scroll=True)
    device.find("Uncounted", scroll=True)
    print("Discard confirmation and restore to the saved cursor passed", flush=True)

    restart(device)
    device.tap("Work")
    device.tap("Discarded drafts", scroll=True)
    device.find("Count 101", scroll=True)
    device.tap("View draft", scroll=True)
    device.find("4 each", scroll=True)
    print("Discarded draft remained readable after restart", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("serial")
    parser.add_argument("--adb-port", type=int, default=5037)
    parser.add_argument("--evidence", type=Path, default=Path(".local/witness"))
    parser.add_argument("--camera-fixture", action="store_true")
    parser.add_argument("--reset-test-app", action="store_true")
    parser.add_argument("--lifecycle-upgrade", type=Path, nargs=3, metavar=("V1_APK", "V2_APK", "V1_DB"))
    args = parser.parse_args()
    device = Emulator(args.serial, args.evidence, args.adb_port)
    device.call("shell", "cmd", "connectivity", "airplane-mode", "enable")
    device.call("shell", "svc", "wifi", "disable")
    if args.lifecycle_upgrade:
        if not args.reset_test_app:
            parser.error("--lifecycle-upgrade requires --reset-test-app on the dedicated emulator")
        lifecycle_upgrade(device, *args.lifecycle_upgrade)
        if args.camera_fixture:
            camera_lookup(device)
            print("Camera lookup using emulator image passed", flush=True)
        return
    if args.reset_test_app:
        device.call("shell", "pm", "clear", PACKAGE)
    device.launch()
    setup(device)
    print("Workspace validation and creation passed", flush=True)
    catalog(device)
    print("Two synthetic catalog saves passed", flush=True)
    lookup(device)
    print("Manual lookup and camera denial fallback passed", flush=True)
    observation(device)
    print("Offline count and cold-process recovery passed", flush=True)
    if args.camera_fixture:
        camera_lookup(device)
        print("Camera lookup using emulator image passed", flush=True)


if __name__ == "__main__":
    main()
