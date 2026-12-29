// Reproduce the fixed source-only samples. The game never calls this script.
// --legacy is for a copy of this script in a trusted v0.1.0 source checkout.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { makeDrill } from "../src/repo.js";
import { boundary } from "../src/practice.js";

const { values, positionals } = parseArgs({
  options: { download: { type: "boolean" }, legacy: { type: "boolean" } },
  allowPositionals: true,
});
if (positionals.length !== 1)
  throw Error(
    "Usage: node scripts/replay-drills.mjs DIRECTORY [--download] [--legacy]",
  );
const root = positionals[0];
if (values.download) mkdirSync(root, { recursive: true });
const { questionFor } = values.legacy
  ? {}
  : await import("../src/questions.js");
const manifest = readFileSync(
  new URL("../docs/drills.csv", import.meta.url),
  "utf8",
)
  .trim()
  .split(/\r?\n/);
assert.equal(
  manifest.shift(),
  "batch,repository,commit,sha256,bytes,legacyCards,legacyBoundary,cards,paired,newLine,recall",
);
assert.equal(manifest.length, 100);
const rows = [];
const seen = new Set();
for (const line of manifest) {
  const [batch, repo, sha, digest, ...fields] = line.split(",");
  assert(["development", "follow-up"].includes(batch));
  assert.match(repo, /^[a-z0-9-]+\/[a-z0-9-]+$/i);
  assert.match(sha, /^[a-f0-9]{40}$/);
  assert.match(digest, /^[a-f0-9]{64}$/);
  assert(!seen.has(repo + "/" + sha));
  seen.add(repo + "/" + sha);
  const [bytes, legacyCount, legacyBoundary, count, paired, newLine, recall] =
    fields.map(Number);
  const file = join(root, sha + ".diff");
  if (values.download && !existsSync(file)) {
    const data = execFileSync(
      "gh",
      [
        "api",
        "--hostname",
        "github.com",
        "-H",
        "Accept: application/vnd.github.diff",
        "repos/" + repo + "/commits/" + sha,
      ],
      { maxBuffer: 16 * 1024 * 1024, timeout: 45000 },
    );
    assert.equal(
      createHash("sha256").update(data).digest("hex"),
      digest,
      sha + " changed",
    );
    writeFileSync(file, data, { flag: "wx" });
  }
  const data = readFileSync(file);
  assert.equal(data.length, bytes, sha);
  assert.equal(createHash("sha256").update(data).digest("hex"), digest, sha);
  const text = new TextDecoder("utf-8", { fatal: true }).decode(data);
  assert(text.startsWith("diff --git "));
  let deck = [];
  try {
    deck = makeDrill(text);
  } catch (error) {
    if (!/^没有找到|^变更超过 512 KiB/.test(error.message)) throw error;
  }
  const kinds = deck.map((card) => {
    if (values.legacy) return boundary(card) ? "boundary" : "recall";
    const q = questionFor(card);
    assert.equal(new Set(q.choices).size, q.choices.length);
    assert(
      q.choices[q.answer] !== undefined &&
        q.feedback[q.answer] &&
        q.explanation,
    );
    return q.kind;
  });
  const single = kinds.filter((k) => ["guard", "logic"].includes(k)).length;
  const memory = kinds.filter((k) => k === "recall").length;
  const pair = deck.length - single - memory;
  const observed = [deck.length, pair, single, memory];
  const expected = values.legacy
    ? [legacyCount, legacyBoundary, 0, legacyCount - legacyBoundary]
    : [count, paired, newLine, recall];
  assert.deepEqual(observed, expected, repo + " " + sha);
  rows.push({ batch, repo, digest, count: deck.length, pair, single, memory });
}
function summarize(group) {
  const total = (k) => group.reduce((v, r) => v + r[k], 0);
  return {
    commits: group.length,
    playable: group.filter((r) => r.count).length,
    withReasoning: group.filter((r) => r.pair + r.single).length,
    cards: total("count"),
    paired: total("pair"),
    newLine: total("single"),
    recall: total("memory"),
  };
}
for (const batch of ["development", "follow-up"]) {
  const group = rows.filter((r) => r.batch === batch);
  assert.equal(group.length, 50);
  const repos = new Set(group.map((r) => r.repo));
  assert.equal(repos.size, 5);
  for (const repo of repos)
    assert.equal(group.filter((r) => r.repo === repo).length, 10);
  const unique = [...new Map(group.map((r) => [r.digest, r])).values()];
  console.log(batch, JSON.stringify(summarize(group)));
  console.log(batch + " distinct diffs", JSON.stringify(summarize(unique)));
}
