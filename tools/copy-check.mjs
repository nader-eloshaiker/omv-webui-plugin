#!/usr/bin/env node
// Checks the English catalogue against style guide section 11 (Simplified Technical English).
//
//   node tools/copy-check.mjs              a count of findings by page area
//   node tools/copy-check.mjs smb nfs      every finding in those areas
//   node tools/copy-check.mjs --all        every finding
//   node tools/copy-check.mjs --strict     exit 1 if anything is found
//
// A placeholder ({{name}}) and a tag (<fs></fs>) count as one word.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const CATALOGUE = fileURLToPath(
  new URL("../web/apps/omv-web-app/src/locales/en/common.json", import.meta.url),
);

const LIMIT = { sentence: 20, sentences: 2, hint: 15, label: 5 };

// Words that 11.3 and 11.4 rule out, with what to use.
const BANNED = [
  [/\bjust\b/i, "cut it"],
  [/\bsimply\b/i, "cut it"],
  [/\bplease\b/i, "cut it"],
  [/\bcurrently\b/i, "cut it"],
  [/\bany more\b/i, "cut it"],
  [/\ba while\b/i, "cut it"],
  [/\bin order to\b/i, "to"],
  [/\bnote that\b/i, "cut it"],
  [/\bcould not\b/i, "cannot, or say what failed"],
  [/\b(is|are) (un)?able to\b/i, "can, cannot"],
  [/\bunable\b/i, "cannot"],
  [/\bmay\b/i, "can, or say the fact"],
  [/\bmight\b/i, "can, or say the fact"],
  [/\bwill be\b/i, "active voice"],
  [/\bdrives?\b/i, "disk or file system"],
  [/\b(en|dis)abled?\b/i, "turn on, turn off"],
  [/\b(en|dis)abling\b/i, "turn on, turn off"],
  [/\bclients?\b/i, "computer"],
  [/\b(?<!virtual |time )machines?\b/i, "computer"],
  [/\berase|destroy/i, "delete, wipe"],
  [/\bactivate/i, "turn on, apply"],
  // 11.1 rule 6: few commas.
  [/, (so|because|which|then)\b/, "result first and 'because' with no comma, 'and then', or two sentences"],
];

const FRONTED =
  /^(Over|After|Before|If|When|Until|With|Without|For|Once|To|Unless|While|Since)\b[^.,:]{0,60},\s/;

const flatten = (node, path, out) => {
  if (typeof node === "string") out.push([path, node]);
  else for (const [key, value] of Object.entries(node)) flatten(value, path ? `${path}.${key}` : key, out);
  return out;
};

// Text for counting words, never for display. A tag (<fs></fs>, <strong>) becomes a break, a
// tag with nothing inside it becomes one word, and a placeholder ({{name}}) becomes one word.
const plain = (text) => {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const close = text[i] === "<" ? text.indexOf(">", i) : -1;
    if (close === -1) {
      out += text[i];
      i += 1;
      continue;
    }
    const tag = text.slice(i + 1, close);
    const empty = !tag.startsWith("/") && text.startsWith(`</${tag}>`, close + 1);
    out += empty ? "X" : "";
    i = empty ? close + 1 + tag.length + 3 : close + 1;
  }
  return out.replace(/\{\{[^}]+\}\}/g, "X");
};

const sentencesOf = (text) =>
  plain(text)
    .split(/(?<=[.!?])\s+(?=[A-Z0-9“"])/)
    .map((s) => s.trim())
    .filter(Boolean);

const words = (text) => text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));

// The fixed status words (style guide 5.5) are names, not prose.
const STATUS_WORDS = new Set(["OK", "Warning", "Critical", "Unknown", "Disabled", "Stopped"]);

const check = (key, text) => {
  const found = [];
  if (STATUS_WORDS.has(text)) return found;
  const sentences = sentencesOf(text);
  const leaf = key.split(".").pop();
  for (const s of sentences) {
    const n = words(s).length;
    if (n > LIMIT.sentence) found.push(`sentence of ${n} words`);
    // 11.1 rule 2: the main clause first, the condition, place or time after it.
    const opener = s.match(FRONTED);
    if (opener && !/^For example\b/.test(s)) found.push(`starts with "${opener[1]} ...,": put the main clause first`);
  }
  if (sentences.length > LIMIT.sentences) found.push(`${sentences.length} sentences`);
  if (/hint$/i.test(leaf)) {
    const n = words(plain(text)).length;
    if (n > LIMIT.hint) found.push(`help text of ${n} words`);
  }
  if (/^(title|label|button|confirm|cancel|save)$/i.test(leaf) && !/[.?!]$/.test(text)) {
    const n = words(plain(text)).length;
    if (n > LIMIT.label) found.push(`label of ${n} words`);
  }
  for (const [pattern, use] of BANNED) {
    const m = plain(text).match(pattern);
    if (m) found.push(`"${m[0]}": ${use}`);
  }
  return found;
};

const args = process.argv.slice(2);
const strict = args.includes("--strict");
const all = args.includes("--all");
const areas = args.filter((a) => !a.startsWith("--"));

const entries = flatten(JSON.parse(readFileSync(CATALOGUE, "utf8")), "", []);
const byArea = new Map();
let total = 0;
for (const [key, text] of entries) {
  const found = check(key, text);
  if (!found.length) continue;
  total += found.length;
  const area = key.split(".")[0];
  if (!byArea.has(area)) byArea.set(area, []);
  byArea.get(area).push([key, text, found]);
}

if (all || areas.length) {
  for (const [area, list] of byArea) {
    if (!all && !areas.includes(area)) continue;
    for (const [key, text, found] of list) console.log(`${key}\n  ${text}\n  > ${found.join("; ")}\n`);
  }
} else {
  const rows = [...byArea].map(([area, list]) => [area, list.reduce((n, [, , f]) => n + f.length, 0)]);
  rows.sort((a, b) => b[1] - a[1]);
  for (const [area, n] of rows) console.log(`${String(n).padStart(5)}  ${area}`);
}
console.log(`${total} findings in ${byArea.size} areas, ${entries.length} strings read.`);
if (strict && total) process.exit(1);
