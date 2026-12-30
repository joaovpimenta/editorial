import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import { parse } from "yaml";
import os from "node:os";
import { diagnoseRepository } from "./lib/repository-health.mjs";

const root = await mkdtemp(path.join(os.tmpdir(), "editorial-health-"));
try {
  const unavailable = () => ({ ok: false, output: "not installed" });
  const missing = await diagnoseRepository({ root, nodeVersion: "22.1.0", run: unavailable });
  assert.equal(missing.status, "error");
  for (const file of [".node-version", "AGENTS.md", "site.config.json", "generation/registry.json", "scripts/validate-site.mjs"]) {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true });
    await writeFile(path.join(root, file), file === ".node-version" ? "22\n" : "fixture");
  }
  const optionalMissing = await diagnoseRepository({ root, nodeVersion: "22.1.0", run: unavailable });
  assert.equal(optionalMissing.status, "warning");
  assert.equal(optionalMissing.checks.filter(check => check.status === "error").length, 0);
  assert.equal(optionalMissing.tts.requiredForSite, false);
  const healthy = await diagnoseRepository({ root, nodeVersion: "22.1.0", run: command => ({ ok: true, output: command === "git" ? "true" : "gh fixture" }) });
  assert.equal(healthy.status, "ok");
  assert.equal((await diagnoseRepository({ root, nodeVersion: "20.0.0", run: unavailable })).checks[0].status, "error");
  assert.equal((await diagnoseRepository({ root, nodeVersion: "24.0.0", run: unavailable })).checks[0].status, "warning");
  assert.match(healthy.commands.init, /init-site\.mjs/);
  assert.match(healthy.commands.validate, /validate-site\.mjs/);
} finally { await rm(root, { recursive: true, force: true }); }
console.log("PASS: repository diagnostics distinguish required failures from optional tools");

for (const [workflow, jobId, before] of [
  ["validate.yml", "browser", "${{ github.event.pull_request.base.sha }}"],
  ["pages.yml", "validate", "${{ steps.deployed_before.outputs.sha }}"],
]) {
  const file = new URL(`../.github/workflows/${workflow}`, import.meta.url);
  const job = parse(await readFile(file, "utf8")).jobs[jobId];
  const install = job.steps.findIndex(step => step.run?.includes("playwright install chromium"));
  const parity = job.steps.findIndex(step => step.run?.includes("scripts/audit-publication-parity.py"));
  assert.ok(install >= 0 && parity > install, `${workflow} must install Chromium before comparing the two builds`);
  assert.equal(job["runs-on"], "ubuntu-24.04", `${workflow} needs a runner supported by the pinned Playwright`);
  assert.equal(job.steps[parity].env.BEFORE_SHA, before);
  assert.equal(job.steps[parity].env.AFTER_SHA, "${{ github.sha }}");
}
console.log("PASS: publication checks use a compatible Chromium runner and the intended revisions");
