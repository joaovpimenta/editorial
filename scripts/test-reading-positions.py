"""Check the audit itself against nested lists and an unrelated speech block."""
import runpy
from pathlib import Path

from playwright.sync_api import Error, sync_playwright

root = Path(__file__).resolve().parent.parent
capture = runpy.run_path(str(root / "scripts/audit-publication-parity.py"))["CAPTURE"]
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page()
    page.set_content("""
        <div class="article-header"><h1 id="article-heading">Guia</h1></div>
        <div id="article-body"><ul><li>Lista<ul><li>Um</li><li>Dois</li></ul></li></ul></div>
    """)
    for script in ("speech.js", "audio.js"):
        page.add_script_tag(path=root / script)
    page.evaluate("""() => {
        const roots = ['#article-heading', '#article-body'].map(s => document.querySelector(s));
        window.__actualBlocks = window.SiteSpeech.buildBlocks(roots, {});
    }""")
    record = page.evaluate(capture, {})
    assert record["mounted"] == record["clone"]
    children = [item for item in record["mounted"] if item["nested"]]
    assert [item["nested"] for item in children] == [[["UL", 0, 0]], [["UL", 0, 1]]]
    assert all(item["blockIndex"] == 1 for item in children)
    page.evaluate("window.__actualBlocks[0].node = document.createElement('li')")
    try:
        page.evaluate(capture, {})
    except Error as exc:
        assert "speech block absent" in str(exc)
    else:
        raise AssertionError("A detached list item passed the narration audit")
    browser.close()
print("PASS: each nested item has a distinct position and unmapped speech fails closed")
