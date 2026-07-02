// SPDX-License-Identifier: MIT
// License expression parsing and copyleft classification.

export type Verdict = {
  raw: string;
  tokens: string[];
  family: string;
  copyleft: boolean;
  denied: boolean;
};

const FAMILY_RULES: ReadonlyArray<readonly [RegExp, string]> = [
  [/^agpl/i, "agpl"],
  [/^gpl/i, "gpl"],
  [/^lgpl/i, "lgpl"],
  [/^mpl/i, "mpl"],
  [/^epl/i, "epl"],
  [/^cddl/i, "cddl"],
  [/^apache/i, "permissive"],
  [/^mit$/i, "permissive"],
  [/^isc$/i, "permissive"],
  [/^bsd/i, "permissive"],
  [/^0bsd$/i, "permissive"],
  [/^unlicense$/i, "public-domain"],
  [/^cc0/i, "public-domain"],
];

const COPYLEFT_FAMILIES: ReadonlySet<string> = new Set([
  "agpl",
  "gpl",
  "lgpl",
  "mpl",
  "epl",
  "cddl",
]);

const OPERATORS = /^(or|and|with)$/i;

export function familyOf(token: string): string {
  for (const rule of FAMILY_RULES) {
    if (rule[0].test(token)) return rule[1];
  }
  return "unknown";
}

export function splitExpression(expression: string): string[] {
  return expression
    .replace(/[()]/g, " ")
    .split(/\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && !OPERATORS.test(part));
}

export function normalizeLicense(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) {
    const parts = value.map(normalizeLicense).filter((part) => part.length > 0);
    return parts.join(" OR ");
  }
  if (value && typeof value === "object" && "type" in value) {
    const typed = (value as { type: unknown }).type;
    if (typeof typed === "string") return typed.trim();
  }
  return "";
}

export function deniedToken(token: string, denyList: readonly string[]): boolean {
  const needle = token.toLowerCase();
  for (const entry of denyList) {
    const deny = entry.trim().toLowerCase();
    if (deny.length === 0) continue;
    if (needle === deny) return true;
    if (needle.startsWith(`${deny}-`)) return true;
    if (needle.startsWith(`${deny}+`)) return true;
  }
  return false;
}

export function classify(raw: string, denyList: readonly string[]): Verdict {
  const text = raw.length > 0 ? raw : "UNLICENSED";
  const tokens = splitExpression(text);
  const families = tokens.map(familyOf);
  const copyleft = families.some((family) => COPYLEFT_FAMILIES.has(family));
  const denied = tokens.some((token) => deniedToken(token, denyList));
  return {
    raw: text,
    tokens,
    family: families[0] ?? "unknown",
    copyleft,
    denied,
  };
}
