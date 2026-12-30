"""Check the publication audit against dependency changes and nested lists."""
import runpy
import tempfile
from pathlib import Path

from playwright.sync_api import Error, sync_playwright

root = Path(__file__).resolve().parent.parent
audit = runpy.run_path(str(root / "scripts/audit-publication-parity.py"))
prepare = audit["prepare_baseline_dependencies"]
with tempfile.TemporaryDirectory() as tmp:
    previous = Path(tmp)
    prepare(previous, "same", "same")
    assert (previous / "node_modules").samefile(root / "node_modules")
with tempfile.TemporaryDirectory() as tmp:
    previous = Path(tmp)
    (previous / "package.json").write_text('{"scripts":{"postinstall":"exit 1"}}')
    (previous / "package-lock.json").write_text('{"lockfileVersion":3,"packages":{"":{}}}')
    modules = previous / "node_modules"
    modules.mkdir()
    (modules / "stale").touch()
    prepare(previous, "old", "new")
    assert not modules.is_symlink() and not (modules / "stale").exists()
print("PASS: unchanged locks share modules, changed locks use a clean install without scripts")

capture = audit["CAPTURE"]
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
