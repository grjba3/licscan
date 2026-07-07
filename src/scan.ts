// SPDX-License-Identifier: MIT
import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { classify, normalizeLicense, type Verdict } from "./license.ts";

export type ManifestHit = {
  path: string;
  name: string;
  version: string;
  verdict: Verdict;
};

export type ScanOptions = {
  deny: readonly string[];
  includeMissing: boolean;
};

const SKIP_DIRS: ReadonlySet<string> = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  "coverage",
]);

const MANIFEST = "package.json";

export async function findManifests(root: string): Promise<string[]> {
  const found: string[] = [];
  const queue: string[] = [resolve(root)];
  while (queue.length > 0) {
    const dir = queue.pop() as string;
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name) && !entry.name.startsWith(".")) {
          queue.push(join(dir, entry.name));
        }
        continue;
      }
      if (entry.isFile() && entry.name === MANIFEST) {
        found.push(join(dir, entry.name));
      }
    }
  }
  return found.sort();
}

export async function scanManifest(
  path: string,
  options: ScanOptions,
): Promise<ManifestHit | null> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await readFile(path, "utf8"));
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const manifest = parsed as Record<string, unknown>;
  const raw = normalizeLicense(manifest["license"] ?? manifest["licenses"]);
  if (raw.length === 0 && !options.includeMissing) return null;
  return {
    path,
    name: typeof manifest["name"] === "string" ? manifest["name"] : "",
    version: typeof manifest["version"] === "string" ? manifest["version"] : "",
    verdict: classify(raw, options.deny),
  };
}

export async function scanTree(
  root: string,
  options: ScanOptions,
): Promise<ManifestHit[]> {
  const paths = await findManifests(root);
  const hits: ManifestHit[] = [];
  for (const path of paths) {
    const hit = await scanManifest(path, options);
    if (hit) hits.push(hit);
  }
  return hits;
}

export function parseJsonLines(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      try {
        const value: unknown = JSON.parse(line);
        if (typeof value === "string") return value;
        if (value && typeof value === "object" && "path" in value) {
          const candidate = (value as { path: unknown }).path;
          if (typeof candidate === "string") return candidate;
        }
      } catch {
        return line;
      }
      return line;
    });
}
