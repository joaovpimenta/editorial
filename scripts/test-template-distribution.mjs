import assert from "node:assert/strict";
import { existsSync, lstatSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compileArticleCorpus } from "./lib/article-corpus.mjs";
import { loadSiteConfig } from "./lib/site-config.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const config = await loadSiteConfig(root);

assert.equal(config.name, "Editorial", "shipped template must keep the default Editorial name");
assert.equal(config.slug, "editorial", "shipped template must keep the default editorial slug");
assert.equal(config.theme, "editorial", "shipped template must keep the default editorial theme");
assert.equal(config.repo, "", "shipped template must keep an empty repo before bootstrap");

assert.equal(existsSync(path.join(root, "content/articles")), false,
  "the retired content/articles directory must not exist in the single self-contained layout");

const articleDirs = readdirSync(path.join(root, "articles"), { withFileTypes: true })
  .map(entry => entry.name)
  .sort();
assert.deepEqual(articleDirs, ["introducao-ao-editorial"],
  "the template ships the single introducao-ao-editorial example article");

for (const relative of ["articles/introducao-ao-editorial/article.md", "articles/introducao-ao-editorial/cover.jpg"]) {
  const stats = lstatSync(path.join(root, relative));
  assert.equal(stats.isFile() && !stats.isSymbolicLink(), true, `${relative} must be a regular file`);
}

const corpus = await compileArticleCorpus(root);
assert.equal(corpus.length, 1);
assert.equal(corpus[0].article.slug, "introducao-ao-editorial");

console.log("PASS: shipped template keeps neutral identity and the single introducao-ao-editorial example.");
