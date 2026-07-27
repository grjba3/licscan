import assert from "node:assert/strict";
import test from "node:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  classify,
  deniedToken,
  normalizeLicense,
  splitExpression,
} from "../src/license.ts";
import { parseJsonLines, scanTree } from "../src/scan.ts";
import { parseArgs } from "../src/cli.ts";

test("splits spdx expressions into tokens", () => {
  assert.deepEqual(splitExpression("(MIT OR GPL-3.0-only)"), [
    "MIT",
    "GPL-3.0-only",
  ]);
});

test("flags copyleft families", () => {
  const verdict = classify("AGPL-3.0-or-later", []);
  assert.equal(verdict.copyleft, true);
  assert.equal(verdict.family, "agpl");
});

test("keeps permissive licenses clean", () => {
  const verdict = classify("MIT", ["GPL-3.0"]);
  assert.equal(verdict.copyleft, false);
  assert.equal(verdict.denied, false);
});

test("matches deny entries by prefix", () => {
  assert.equal(deniedToken("GPL-3.0-only", ["GPL-3.0"]), true);
  assert.equal(deniedToken("LGPL-2.1", ["GPL-3.0"]), false);
});

test("normalizes object and array license fields", () => {
  assert.equal(normalizeLicense({ type: "ISC" }), "ISC");
  assert.equal(normalizeLicense(["MIT", "Apache-2.0"]), "MIT OR Apache-2.0");
  assert.equal(normalizeLicense(undefined), "");
});

test("reads manifest paths from json lines", () => {
  const input = '"./a/package.json"\n{"path":"./b/package.json"}\n';
  assert.deepEqual(parseJsonLines(input), [
    "./a/package.json",
    "./b/package.json",
  ]);
});

test("scans a tree and reports denied manifests", async () => {
  const root = await mkdtemp(join(tmpdir(), "licscan-"));
  await mkdir(join(root, "pkg"), { recursive: true });
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({ name: "root", license: "MIT" }),
  );
  await writeFile(
    join(root, "pkg", "package.json"),
    JSON.stringify({ name: "dep", license: "GPL-3.0-only" }),
  );
  const hits = await scanTree(root, { deny: ["GPL-3.0"], includeMissing: false });
  await rm(root, { recursive: true, force: true });
  assert.equal(hits.length, 2);
  assert.equal(hits.filter((hit) => hit.verdict.denied).length, 1);
});

test("parses cli flags", () => {
  const options = parseArgs([".", "--deny", "GPL-3.0", "--summary", "--quiet"]);
  assert.equal(options.root, ".");
  assert.deepEqual(options.deny, ["GPL-3.0"]);
  assert.equal(options.summary, true);
  assert.equal(options.quiet, true);
});
