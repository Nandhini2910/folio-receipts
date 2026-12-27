"""Smoke-test the signed Cloud APK only on the disposable API 36 CI emulator."""
import re
import subprocess
import time
import xml.etree.ElementTree as ET


def shell(*args):
    return subprocess.check_output(["adb", "shell", *args], text=True, timeout=15)


def find_label(label):
    for _ in range(8):
        time.sleep(1)
        shell("uiautomator", "dump", "/sdcard/cloud-launch.xml")
        xml = shell("cat", "/sdcard/cloud-launch.xml")
        for node in ET.fromstring(xml).iter("node"):
            if label in (node.get("text"), node.get("content-desc")):
                return [int(x) for x in re.findall(r"\d+", node.get("bounds"))]
    raise AssertionError("Missing " + label)


if shell("getprop", "ro.kernel.qemu").strip() != "1":
    raise RuntimeError("Requires a disposable emulator")
shell("am", "start", "-W", "-n", "app.folio.ledger.beta.cloud/app.folio.ledger.MainActivity")
left, top, right, bottom = find_label("Unlock Folio")
shell("input", "tap", str((left + right) // 2), str((top + bottom) // 2))
time.sleep(3)
shell("input", "text", "482653")
shell("input", "keyevent", "66")
find_label("Folio Cloud")
find_label("Sign in")
shell("input", "swipe", "355", "970", "355", "360", "350")
find_label("Create an account")
print("PASS Cloud APK unlock and sign-in screen")
