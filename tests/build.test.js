import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

test("a CRLF checkout builds the same HTML but edited license text fails", async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), "devquest-build-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  for (const dir of ["src", "art/web", "node_modules/@fontsource"]) {
    await cp(dir, join(cwd, dir), { recursive: true, dereference: true });
  }
  const build = () =>
    spawnSync(process.execPath, [resolve("scripts/build.mjs")], {
      cwd,
      encoding: "utf8",
    });
  const output = join(cwd, "dist/site/index.html");
  const license = join(cwd, "art/web/OFL.txt");
  let expected;
  for (const eol of ["\n", "\r\n"]) {
    for (const name of [
      "src/template.html",
      "src/style.css",
      "art/web/OFL.txt",
    ]) {
      const file = join(cwd, name);
      const text = await readFile(file, "utf8");
      await writeFile(file, text.replace(/\r?\n/g, eol));
    }
    const result = build();
    assert.equal(result.status, 0, result.stderr);
    const html = await readFile(output);
    if (expected) assert.deepEqual(html, expected);
    expected = html;
  }
  await writeFile(license, "X" + (await readFile(license, "utf8")).slice(1));
  const invalid = build();
  assert.equal(invalid.status, 1);
  assert.match(invalid.stderr, /Check the bundled font and license/);
});
