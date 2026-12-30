import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildMarkdownPreview } from "./lib/markdown-site-artifact.mjs";
import { parse } from "parse5";
import { loadSiteConfig, validateSiteConfig } from "./lib/site-config.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TEXT_EXTENSIONS = new Set([".html", ".js", ".css", ".json", ".webmanifest", ".svg", ".txt", ".md"]);
const FORBIDDEN = /tech[\s_-]?topics|joaovpimenta|\bedital\b/i;

function parseBuiltSiteConfig(text) {
  const assignment = text.trim().match(/^window\.SiteConfig=(\{[\s\S]*\});$/);
  assert.ok(assignment, "site-config.js must assign a window.SiteConfig JSON object");
  return validateSiteConfig(JSON.parse(assignment[1]));
}

function repositoryLinks(node) {
  const attrs = new Map(node.attrs?.map(attr => [attr.name, attr.value]));
  const link = node.tagName === "a" && attrs.get("class")?.split(/\s+/).includes("github-stars");
  return link ? [attrs] : (node.childNodes ?? []).flatMap(repositoryLinks);
}

async function checkRepositoryLinks(directory, repo) {
  const catalog = JSON.parse(await readFile(path.join(directory, "assets/articles-catalog.json"), "utf8"));
  const pages = ["index.html", "article.html", ...catalog.articles.map(article => `${article.slug}/index.html`)];
  for (const page of pages) {
    const links = repositoryLinks(parse(await readFile(path.join(directory, page), "utf8")));
    assert.equal(links.length, 1, `${page} must have a single .github-stars link`);
    const expected = `https://github.com/${repo}`;
    assert.equal(links[0].get("href"), expected, `${page} must point .github-stars to ${expected}`);
    assert.equal(links[0].has("hidden"), !repo, `${page} has incorrect .github-stars visibility`);
  }
}

function parseArgs(argv) {
  let targetRoot = null;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--root") {
      if (!argv[i + 1]) throw new Error("--root requires a directory");
      targetRoot = path.resolve(argv[++i]);
    } else {
      throw new Error(`Unknown option: ${argv[i]}`);
    }
  }
  return { targetRoot };
}

async function walkFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walkFiles(full)));
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
  return files;
}

const { targetRoot } = parseArgs(process.argv.slice(2));
let temporaryRoot = null;
let auditRoot = targetRoot;

try {
  if (!auditRoot) {
    temporaryRoot = await mkdtemp(path.join(os.tmpdir(), "editorial-debrand-audit-"));
    const preview = await buildMarkdownPreview({
      root,
      sourceSha: "a".repeat(40),
      destination: path.join(temporaryRoot, "dist"),
    });
    auditRoot = preview.destination;
  }

  const builtConfig = parseBuiltSiteConfig(await readFile(path.join(auditRoot, "site-config.js"), "utf8"));
  if (!targetRoot) {
    const expectedConfig = await loadSiteConfig(root);
    assert.equal(builtConfig.repo, expectedConfig.repo, "built site-config.js repo must match site.config.json");
    assert.equal(builtConfig.name, expectedConfig.name, "built site-config.js name must match site.config.json");
  }

  const configuredRepo = builtConfig.repo;
  await checkRepositoryLinks(auditRoot, configuredRepo);

  const files = (await walkFiles(auditRoot)).sort();
  assert(files.length > 0, `no files found to audit in ${auditRoot}`);
  const violations = [];
  let scanned = 0;

  // Strip only the configured repository owner inside its exact repo references so
  // residual links (such as owner/editorial or owner/tech-topics) still fail.
  const configuredRepoName = configuredRepo ? configuredRepo.split("/")[1] : "";
  const expectedHref = `href="https://github.com/${configuredRepo}"`;

  for (const filePath of files) {
    if (!TEXT_EXTENSIONS.has(path.extname(filePath).toLowerCase())) continue;
    scanned += 1;
    const relPath = path.relative(auditRoot, filePath).split(path.sep).join("/");
    let text = await readFile(filePath, "utf8");
    if (relPath === "site-config.js" && configuredRepo) {
      const sanitizedConfig = { ...builtConfig, repo: configuredRepoName };
      text = `window.SiteConfig=${JSON.stringify(sanitizedConfig).replace(/</g, "\\u003c")};`;
    }
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      const lineToScan = configuredRepo && relPath.endsWith(".html")
        ? lines[i].replaceAll(expectedHref, `href="https://github.com/${configuredRepoName}"`)
        : lines[i];
      if (FORBIDDEN.test(lineToScan)) {
        violations.push(`${relPath}:${i + 1}: ${lines[i].trim().slice(0, 140)}`);
      }
    }
  }

  assert.equal(violations.length, 0, `Forbidden brand references found in built output:\n${violations.join("\n")}`);
  console.log(`PASS: debranding audit clean across ${scanned} built text files in ${path.relative(root, auditRoot) || auditRoot}.`);
} finally {
  if (temporaryRoot) await rm(temporaryRoot, { recursive: true, force: true });
}
