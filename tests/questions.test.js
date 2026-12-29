import { test } from "node:test";
import assert from "node:assert/strict";
import { makeDrill } from "../src/repo.js";
import { boundary, questionFor, reasoning } from "../src/questions.js";
import { training } from "../src/training.js";

const ask = (before, after, file = "sample.py") =>
  questionFor({ before, after, file });
const answer = (q) => q.choices[q.answer];
const patch = (before, after, file = "sample.py") =>
  `--- a/${file}\n+++ b/${file}\n@@ -1 +1 @@\n-${before}\n+${after}\n`;
function verifyQuestion(q, kind) {
  assert.equal(q.kind, kind);
  assert.equal(q.choices.length, 3);
  assert.equal(new Set(q.choices).size, 3);
  assert.equal(q.feedback.length, q.choices.length);
  assert.ok(q.feedback.every((s) => s.trim()));
  assert.ok(q.explanation.includes(q.feedback[q.answer]));
}
function verifyWitness(q, kind, differs) {
  verifyQuestion(q, kind);
  const correct = q.choices.filter((s) =>
    differs(s === "None" ? null : Number(s)),
  );
  assert.deepEqual(correct, [answer(q)]);
}

test("the two offline packs ask eight different questions with concrete answers", () => {
  const questions = training.flatMap((pack) => pack.cards.map(questionFor));
  assert.deepEqual(
    questions.map((q) => q.kind),
    [
      "boundary",
      "range",
      "assertion",
      "keyword",
      "truth",
      "attribute",
      "logic",
      "guard",
    ],
  );
  assert.deepEqual(questions.map(answer), [
    "80",
    "3",
    "0",
    "def stub(*, email=None):",
    "0",
    "旧版抛出异常，新版跳过分支",
    "求值 2 项，结果为真",
    "真、真、假",
  ]);
  for (const q of questions) verifyQuestion(q, q.kind);
});

test("an integer witness must distinguish the two rules, with two controls", () => {
  for (const n of [-9999999, -42, 0, 5, 9999999]) {
    for (const [lhs, rhs, file] of [
      [`return price > ${n}`, `return price >= ${n}`, "shop.py"],
      [`if (x <= ${n}) {`, `if (x < ${n}) {`, "control.ts"],
      [`return x != ${n}`, `return x != ${n + 1}`, "count.py"],
    ]) {
      if (n === 9999999 && lhs.includes("!=")) continue;
      const q = ask(lhs, rhs, file);
      verifyWitness(q, "boundary", (v) =>
        lhs.includes("!=") ? (v !== n) !== (v !== n + 1) : v === n,
      );
    }
  }
  verifyWitness(
    ask("return row.n === 3;", "return row.n === 5;", "sheet.js"),
    "boundary",
    (x) => x === 3 || x === 5,
  );
  verifyWitness(
    ask("if n < 8:", "if n <= 10:"),
    "boundary",
    (x) => x >= 8 && x <= 10,
  );
});

test("Python identity, truth, membership and assertions agree with independent checks", () => {
  const cases = [
    ["if not item.size:", "if item.size is None:", (x) => x === 0],
    ["if x:", "if x is not None:", (x) => x === 0],
    ["if x is None:", "if x in (None, 7):", (x) => x === 7],
    ["elif x in (3,):", "elif x in [3, 4]:", (x) => x === 4],
    ["if x not in [0]:", "if x not in (0, -7):", (x) => x === -7],
  ];
  for (const [before, after, differs] of cases)
    verifyWitness(ask(before, after), "truth", differs);
  const q = ask("self.assertFalse(ok())", "self.assertIsNone(ok())");
  verifyWitness(q, "assertion", (x) => x === 0);
  assert.match(q.explanation, /旧版断言通过，新版断言失败/);
});

test("range witnesses match actual iteration, including empty and descending ranges", () => {
  const expand = ([from, until, step]) => {
    const values = [];
    for (let i = from; step > 0 ? i < until : i > until; i += step)
      values.push(i);
    return values;
  };
  for (const [a, b] of [
    [
      [0, 3, 1],
      [0, 4, 1],
    ],
    [
      [3, -4, -2],
      [3, -1, -2],
    ],
    [
      [1, 8, 3],
      [1, 8, 2],
    ],
    [
      [-5, 0, 1],
      [-5, 0, -1],
    ],
  ]) {
    const loop = (args) => `for item in range(${args.join(", ")}):`;
    const q = ask(loop(a), loop(b));
    verifyWitness(
      q,
      "range",
      (x) => expand(a).includes(x) !== expand(b).includes(x),
    );
    assert.match(q.explanation, /取到这个值/);
  }
  assert.equal(answer(ask("for i in range(3):", "for i in range(4):")), "3");
});

test("call shape and missing attributes are limited to explicitly stated assumptions", () => {
  const keyword = ask(
    "it = iter(data.items())",
    "it = iter(data.items(multi=True))",
  );
  verifyQuestion(keyword, "keyword");
  assert.match(keyword.prompt, /最内层的 data\.items/);
  assert.equal(answer(keyword), "def stub(*, multi=None):");
  assert.match(keyword.explanation, /默认值/);
  const attr = ask("if obj.debug:", "if getattr(obj, 'debug', None):");
  verifyQuestion(attr, "attribute");
  assert.match(attr.explanation, /AttributeError/);
});

test("single-line guards use explicit substitutions and short-circuit questions use stated truth values", () => {
  for (const [line, file, value] of [
    ["if result:", "a.py", "假、假、真"],
    ["if task.count == -2:", "a.py", "假、真、假"],
    ["if not result:", "a.py", "真、真、假"],
    ["if result is None:", "a.py", "真、假、假"],
    ["if (row) {", "a.ts", "假、假、真"],
    ["if (!row) return;", "a.js", "真、真、假"],
    ["if (n >= 4) break;", "a.mjs", "假、真、真"],
    ["if failed and task.remove:", "a.py", "求值 1 项，结果为假"],
    ["if (done || check()) return;", "a.js", "求值 1 项，结果为真"],
    ["if (ready && fresh && valid()) {", "a.ts", "求值 2 项，结果为假"],
  ]) {
    const q = ask("", line, file);
    verifyQuestion(q, value.startsWith("求值") ? "logic" : "guard");
    assert.equal(answer(q), value);
    assert.match(q.prompt, /新行/);
  }
});

test("JavaScript length guards use numeric lengths, including the empty case", () => {
  for (const [line, expected] of [
    ["if (p.issues.length) return;", "假、真、真"],
    ["if (!items.length) {", "真、假、假"],
  ]) {
    const q = ask("", line, "sample.ts");
    verifyQuestion(q, "guard");
    assert.match(q.prompt, /0、1、2/);
    assert.doesNotMatch(q.prompt, /\[\]|""/);
    assert.equal(answer(q), expected);
  }
});

test("recognizing an isolated comparison does not make arbitrary files executable examples", () => {
  const before = "return total > 50",
    after = "return total >= 50";
  assert.equal(boundary({ before, after }).n, 50);
  for (const file of ["shop.py", "src/cart.ts", "demo.jsx", "count.mjs"])
    assert.equal(ask(before, after, file).kind, "boundary");
  for (const file of [
    "",
    "README.md",
    "sample.py.txt",
    "config.yml",
    "lib.rs",
    "ui.css",
  ]) {
    assert.equal(ask(before, after, file).kind, "recall");
    assert.equal(
      reasoning({ file, before: "", after: "if (total) return;" }),
      null,
    );
  }
});

test("unsupported, ambiguous or equivalent pairs preserve recall without invented behavior", () => {
  for (const [before, after, file] of [
    ["return x < 1", "return y <= 1"],
    ["return x > 1", "return x >= 2"],
    ["return x > 1", "return x <= 1"],
    ["return 1 > 1", "return 1 >= 1"],
    ["return True > 1", "return True >= 1"],
    ["return a..b > 2", "return a..b >= 2"],
    ["return x > 010", "return x >= 010"],
    ["return x > 10000000", "return x >= 10000000"],
    ["return\nx > 1", "return\nx >= 1"],
    ["return\u2028x > 1", "return\u2028x >= 1"],
    ["if x is None:", "if x in (1):"],
    ["if x is None:", "if x in [None, 1.0]:"],
    ["if x is None:", "if x in (None, run()):"],
    ["if x:", "if x is None:", "not-code.md"],
    ["if x:", "if obj.x is not None:"],
    ["if a.x:", 'if getattr(a, "y", None):'],
    ["if a.x:", 'if getattr(b, "x", None):'],
    ["if a.x:", 'if getattr(a, "x", True):'],
    ["for i in range(5):", "for i in range(1, 5, 0):"],
    ["for i in range(5):", "for k in range(6):"],
    ["for i in range(5):", "for i in range(0, 5, 1):"],
    ["self.assertTrue(a)", "self.assertIsNotNone(b)"],
    ["self.assertTrue(1)", "self.assertIsNotNone(1)"],
    ["notify()", "notify(class=True)"],
    ["notify()", "notify(__debug__=True)"],
    ["result = wrap(wrap())", "result = wrap(wrap(enabled=True))"],
    ["lib.fn(lib.fn())", "lib.fn(lib.fn(key=1))"],
    ["x = notify()", "y = notify(to=1)"],
    ["it = wrap(items())", "it = other(items(multi=True))"],
    ["if (x) {", "if (a && b || c) {", "f.js"],
    ["if (x) {", 'if (foo("a && b")) {', "f.js"],
    ["if (x) {", "if (x && !x) {", "f.js"],
    ["if (x) {", "if (x && y /* test */) {", "f.js"],
  ]) {
    const card = ask(before, after, file);
    assert.equal(card.kind, "recall", after);
    assert.equal(answer(card), after);
  }
  assert.equal(
    reasoning({
      file: "demo.py",
      before: "",
      after: " ".repeat(160) + "if x:",
    }),
    null,
  );
});

test("parse pure insertions at the actual new line; avoid redundant recall and repeated guards", () => {
  const diff = [
    "--- a/task.py",
    "+++ b/task.py",
    "@@ -4,3 +20,8 @@",
    " def task():",
    "+    if a:",
    "+        run()",
    "     setup()",
    "-    finish()",
    "+    if b:",
    "+        close()",
    "+    if not success:",
    "+        return",
  ].join("\r\n");
  const cards = makeDrill(diff);
  assert.deepEqual(
    cards.map((c) => [c.line, c.before, c.after]),
    [
      [21, "", "    if a:"],
      [26, "", "    if not success:"],
    ],
  );
  const inserted =
    "--- /dev/null\n+++ b/demo.ts\n@@ -0,0 +1,10 @@\n" +
    "+// setup\n".repeat(9) +
    "+if (s && next) return;\n";
  const [only] = makeDrill(inserted);
  assert.equal(only.line, 10);
  assert.equal(questionFor(only).kind, "logic");
  for (const bad of [
    inserted.replace("+1,10", "+1,11"),
    inserted.replace("demo.ts", "dist/demo.ts"),
    inserted.replace("demo.ts", "demo.min.js"),
    inserted.replace("if (s && next) return;", "doWork();"),
  ])
    assert.throws(() => makeDrill(bad), /练习|补丁/);
});

test("prefer paired witnesses, then new guards, then code, with at most one maintenance-only card", () => {
  const noise =
    patch("version = '0.1.0'", "version = '0.2.0'", "setup.py") +
    patch("old", "https://example.com", "config.js");
  const prose = patch("first", "second", "readme.md");
  const code = patch("name = 'old'", "name = 'new'");
  const guard = "--- a/g.py\n+++ b/g.py\n@@ -0,0 +1 @@\n+if available:\n";
  const comparison = patch("if n > 2:", "if n >= 2:");
  const cards = makeDrill(
    noise + prose + code + guard + comparison + comparison,
  );
  assert.deepEqual(
    cards.map((c) => questionFor(c).kind),
    ["boundary", "guard", "recall"],
  );
  assert.equal(cards[2].file, "sample.py");
  assert.equal(makeDrill(noise).length, 1);
  assert.equal(makeDrill(noise + prose).length, 1);
  assert.throws(
    () => makeDrill(comparison.repeat(5) + "@@ -1 +1 @@\n-old"),
    /补丁/,
  );
});

test("mixed patches retain code containing version substrings and skip metadata fields", () => {
  const docs = patch("before", "after", "README.md");
  for (const name of ["conversion", "inversion", "versioned"]) {
    const change = patch(
      "result = original(order)",
      `result = convert_currency_using_${name}_rate(order)`,
      "pricing.py",
    );
    assert.deepEqual(
      makeDrill(docs + change).map((c) => c.file),
      ["pricing.py", "README.md"],
    );
  }
  for (const field of [
    "version = 2",
    "  __version__ = '3'",
    '  "version": "next",',
    "    - uses: org/name@v1",
    "  rev: v2",
  ])
    assert.deepEqual(
      makeDrill(patch("old", field) + docs).map((c) => c.file),
      ["README.md"],
    );
  for (const line of ["version == 2", "uses = count()", "rev = reverse()"])
    assert.equal(makeDrill(patch("old", line) + docs)[0].file, "sample.py");
});

test("function names and imported expressions are never called", (t) => {
  const probe = t.mock.method(globalThis, "fetch", () => {
    throw Error("executed");
  });
  const [call, memory] = makeDrill(
    patch("fetch()", "fetch(debug=True)") +
      patch(
        "return x > 10;",
        'return fetch("https://example.com");',
        "tool.js",
      ).replace("https://example.com", "/path"),
  );
  assert.equal(questionFor(call).kind, "keyword");
  assert.equal(questionFor(memory).kind, "recall");
  assert.equal(probe.mock.callCount(), 0);
});
