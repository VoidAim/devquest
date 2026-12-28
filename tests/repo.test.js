import { test } from "node:test";
import assert from "node:assert/strict";
import { listCommits, commitDiff, makeDrill } from "../src/repo.js";
const url = "https://github.com/org/repo";
const sha = "a".repeat(40);
const commit = url + "/commit/" + sha;
const patch = (file = "src/test.js") =>
  [
    "diff --git a/" + file + " b/" + file,
    "--- a/" + file,
    "+++ b/" + file,
    "@@ -2,4 +4,5 @@ code",
    " start",
    "-  old",
    "+  new",
    "+  more",
    " next",
    "-old2",
    "+new2",
    "",
  ].join("\n");

test("links restrict all requests to GitHub repository paths", async (t) => {
  const f = t.mock.method(globalThis, "fetch", () => {
    throw Error("unexpected");
  });
  for (const input of [
    url + "/..",
    "https://github.com/a/..",
    url + "?x=1",
    url + "#x",
    url.replace("github.com", "github.com@example.org"),
    url.replace("https", "http"),
    url + "/x",
    url.replace("org", "％"),
    "https://github.com/o/x%2f",
    null,
    commit,
  ])
    await assert.rejects(listCommits(input), /地址/);
  for (const input of [
    url,
    commit + "4",
    commit.slice(0, -2),
    commit + "?q=1",
    commit + "/users",
    "//github.com/" + sha,
  ])
    await assert.rejects(commitDiff(input), /链接/);
  assert.equal(f.mock.callCount(), 0);
});
test("commit links are reconstructed, redirects and credentials disabled", async (t) => {
  const f = t.mock.method(globalThis, "fetch", async (input, opts) => {
    assert.equal(opts.credentials, "omit");
    assert.equal(opts.redirect, "error");
    assert.equal(opts.referrerPolicy, "no-referrer");
    assert.deepEqual(Object.keys(opts.headers), ["Accept"]);
    assert.equal(opts.method, "GET");
    if (input.endsWith(sha)) {
      assert.equal(
        input,
        "https://api.github.com/repos/org/repo/commits/" + sha,
      );
      assert.equal(opts.headers.Accept, "application/vnd.github.diff");
      return new Response(patch());
    }
    assert.equal(
      input,
      "https://api.github.com/repos/org/repo/commits?per_page=10",
    );
    return Response.json(
      Array(12).fill({
        sha,
        html_url: "https://example.org",
        commit: { message: "修复\nmore" },
      }),
    );
  });
  const list = await listCommits(url + ".git/");
  assert.equal(list.length, 10);
  assert.deepEqual(list[0], { id: sha, title: "修复", url: commit });
  assert.equal(await commitDiff(list[0].url), patch());
  assert.equal(f.mock.callCount(), 2);
});
test("handles HTTP errors and incomplete, invalid or oversized responses", async (t) => {
  let result;
  t.mock.method(globalThis, "fetch", async () => result);
  for (const [status, message] of [
    [403, /受限/],
    [429, /受限/],
    [404, /找不到/],
    [409, /还没有/],
    [206, /失败/],
    [500, /失败/],
  ]) {
    result = new Response("", { status });
    await assert.rejects(listCommits(url), message);
  }
  for (const s of [
    "bad json",
    "{}",
    "[]",
    '[{"sha":"a"}]',
    new Uint8Array([237, 128]),
    null,
  ]) {
    result = new Response(s);
    await assert.rejects(listCommits(url), /不完整|还没有|无法读取/);
  }
  result = new Response("a".repeat(512 * 1024 + 1));
  await assert.rejects(commitDiff(commit), /512/);
  result = new Response("x", { headers: { "Content-Length": "524289" } });
  await assert.rejects(listCommits(url), /512/);
  result = new Response("<html>not a patch");
  await assert.rejects(commitDiff(commit), /不完整/);
});
test("separate contiguous edits, preserve indentation and account for insertions", () => {
  assert.deepEqual(makeDrill(patch().replaceAll("\n", "\r\n")), [
    {
      file: "src/test.js",
      before: "  old",
      after: "  new\n  more",
      context: "start",
      line: 5,
    },
    {
      file: "src/test.js",
      before: "old2",
      after: "new2",
      context: "next",
      line: 8,
    },
  ]);
});
test("unified patch with no final newline and no counts is still valid", () => {
  const pair = makeDrill(
    "--- abc\n+++ abc\n@@ -5 +9 @@\n-before\n\\ No newline at end of file\n+after\n\\ No newline at end of file",
  )[0];
  assert.equal(pair.line, 9);
  assert.equal(pair.after, "after");
  assert.equal(pair.before, "before");
});
test("unrelated additions, skipped files, malformed counts and missing text cannot become questions", () => {
  const prefix = "--- a/test\n+++ b/test\n";
  for (const payload of [
    "",
    null,
    "\x00",
    "Binary files a/foo and b/foo differ",
    prefix + "@@ -1,2 +1,2 @@\n-old\n context\n+new",
    prefix + "@@ -1 +1 @@\n-old\n+old",
    patch().slice(0, -6),
    patch() + "-more\n+new",
    patch() + "@@ -2,4 +4,3 @@\n -",
    patch("src/lib.min.js"),
    patch("package-lock.json"),
    patch("dist/file.js"),
    patch("src/app.generated.ts"),
  ])
    assert.throws(() => makeDrill(payload), /补丁|练习/);
  assert.throws(() => makeDrill("汉".repeat(180000)), /512/);
});
test("prioritize code over docs, never evaluate markup or expressions", () => {
  const results = makeDrill(
    patch("notes.md") +
      patch().replace("  new", "  <img src=x>") +
      patch("lib.ts"),
  );
  assert.equal(results.length, 3);
  assert.equal(results[0].file, "src/test.js");
  assert.match(results[0].after, /<img src=x>/);
});

test("Git's default octal escaped UTF-8 file names become readable labels", () => {
  const diff = String.raw`--- "a/\351\202\256\350\264\271.js"
+++ "b/\351\202\256\350\264\271.js"
@@ -1 +1 @@
-old
+new
`;
  assert.equal(makeDrill(diff)[0].file, "邮费.js");
  assert.throws(() => makeDrill(diff.replaceAll("b/", "b/dist/")));
  assert.throws(() => makeDrill(diff.replaceAll("\\351", "\\377")));
});
