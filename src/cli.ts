// SPDX-License-Identifier: MIT
import { argv, exit, stderr, stdin, stdout } from "node:process";
import { pathToFileURL } from "node:url";
import {
  parseJsonLines,
  scanManifest,
  scanTree,
  type ManifestHit,
} from "./scan.ts";

export type CliOptions = {
  root: string;
  deny: string[];
  includeMissing: boolean;
  quiet: boolean;
  summary: boolean;
  fromStdin: boolean;
};

const USAGE =
  "usage: licscan <dir> [--deny <id>]... [--from-stdin] [--include-missing] [--quiet] [--summary]";

export function parseArgs(args: readonly string[]): CliOptions {
  const options: CliOptions = {
    root: ".",
    deny: [],
    includeMissing: false,
    quiet: false,
    summary: false,
    fromStdin: false,
  };
  const positional: string[] = [];
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--deny") {
      const value = args[index + 1];
      if (value === undefined) throw new Error("--deny needs a value");
      options.deny.push(value);
      index += 1;
    } else if (arg === "--include-missing") {
      options.includeMissing = true;
    } else if (arg === "--quiet") {
      options.quiet = true;
    } else if (arg === "--summary") {
      options.summary = true;
    } else if (arg === "--from-stdin") {
      options.fromStdin = true;
    } else if (arg.startsWith("--")) {
      throw new Error(`unknown flag: ${arg}`);
    } else {
      positional.push(arg);
    }
  }
  if (positional.length > 0) options.root = positional[0];
  return options;
}

function renderLine(hit: ManifestHit): string {
  return JSON.stringify({
    path: hit.path,
    name: hit.name,
    version: hit.version,
    license: hit.verdict.raw,
    family: hit.verdict.family,
    copyleft: hit.verdict.copyleft,
    denied: hit.verdict.denied,
  });
}

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of stdin) {
    chunks.push(Buffer.from(chunk as Buffer));
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function run(options: CliOptions): Promise<number> {
  const scanOptions = {
    deny: options.deny,
    includeMissing: options.includeMissing,
  };
  let hits: ManifestHit[] = [];
  if (options.fromStdin) {
    for (const path of parseJsonLines(await readStdin())) {
      const hit = await scanManifest(path, scanOptions);
      if (hit) hits.push(hit);
    }
  } else {
    hits = await scanTree(options.root, scanOptions);
  }
  if (!options.quiet) {
    for (const hit of hits) stdout.write(`${renderLine(hit)}\n`);
  }
  const denied = hits.filter((hit) => hit.verdict.denied).length;
  if (options.summary) {
    stderr.write(`scanned ${hits.length} manifests, ${denied} denied\n`);
  }
  return denied > 0 ? 1 : 0;
}

async function main(): Promise<void> {
  try {
    exit(await run(parseArgs(argv.slice(2))));
  } catch (error) {
    stderr.write(`${(error as Error).message}\n${USAGE}\n`);
    exit(2);
  }
}

if (argv[1] && import.meta.url === pathToFileURL(argv[1]).href) {
  void main();
}
