"""Exercise the cross-platform comparison in Chromium without editing the reference."""
import json
import runpy
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

snapshot = runpy.run_path(str(Path(__file__).with_name("snapshot-visual.py")))
inventory = {"version": 2, "properties": ["transform-origin", "outline-width", "outline-style", "color"]}
config = {"key": "test", "ready": "a", "elements": [{"key": "link", "selector": "a"}]}


def capture(page):
    measured = snapshot["capture_page"](page, config, inventory)
    return {"inventoryVersion": 2, "pages": {"test": {"mobile": measured}}, "dom": {}, "screenshots": {}}


with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    browser = pw.chromium.launch()
    context, page = snapshot["new_page"](browser, {"width": 390, "height": 844})
    page.goto("about:blank")
    assert page.evaluate("speechSynthesis.getVoices().some(voice => voice.lang === 'pt-BR')")
    page.set_content('<a style="display:block;width:200px;height:40px">Test</a>')
    reference = capture(page)
    link = reference["pages"]["test"]["mobile"]["elements"]["link"]
    link.pop("computedOrigin", None)  # Existing v2 records contain resolved pixels only.
    link["style"]["outline-width"] = "3px"
    Path(tmp, "snapshot.json").write_text(json.dumps(reference), encoding="utf-8")

    page.add_style_tag(content="a{width:220px!important;outline:none}")
    other_os = capture(page)
    compare = snapshot["compare_snapshot"]
    assert not compare(other_os, Path(tmp), inventory, styles_and_dom_only=True)
    assert compare(other_os, Path(tmp), inventory), "full comparison must still flag the pixel change"

    page.add_style_tag(content="a{transform-origin:top left;outline:2px solid;color:red}")
    errors = compare(capture(page), Path(tmp), inventory, styles_and_dom_only=True)
    for prop in inventory["properties"]:
        assert any("/" + prop + ":" in error for error in errors), (prop, errors)
    context.close()
    browser.close()
print("PASS: cross-platform defaults, strict pixels and deliberate style changes")
