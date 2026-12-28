import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cases,
  probe,
  regress,
  guarding,
  shipping,
  importing,
} from "../src/cases.js";
import {
  stats,
  begin,
  submit,
  purchase,
  fresh,
  restore,
} from "../src/progress.js";
import { inspectLab } from "../src/lab.js";
import { boundary } from "../src/practice.js";

test("pinned checkout witness and stock control", () => {
  assert.deepEqual(
    [49, 50, 51].map((n) => probe(0, n).hit),
    [false, true, false],
  );
  assert.equal(shipping(50).fee, 6);
  assert.equal(shipping(50, 1).fee, 0);
  assert.equal(shipping(50, 0).stock, false);
  assert.equal(shipping(50, 1).stock, true);
});
test("depth boundary is isolated and display and saved file agree after repair", () => {
  assert.deepEqual(
    [49, 50, 51].map((n) => probe(1, n).hit),
    [false, true, false],
  );
  assert.deepEqual(importing(50), {
    shown: "A",
    saved: "B",
    stage: "分析失败",
  });
  for (let i = 0; i <= 70; i++) {
    for (const fail of [false, true]) {
      const row = importing(i, 2, fail);
      assert.equal(row.saved, row.shown);
      assert.equal(row.saved, fail || i >= 50 ? "A" : "B");
    }
  }
});
test("earlier Write crossing read window must invalidate the series", () => {
  for (const end of [0, 1, 2, 3]) {
    assert.equal(guarding(end), true);
    assert.equal(guarding(end, 0), end === 0);
    assert.equal(guarding(end, 0, false), false);
  }
});
const win = [1, 2, 0];
for (const [i, c] of cases.entries())
  test("only one repair passes all tests in " + c.title, () => {
    for (let j = 0; j < 3; j++) {
      const rows = regress(i, j);
      assert.equal(rows.length, 4);
      assert.equal(
        rows.every((r) => r.pass),
        j === win[i],
      );
    }
  });
test("game transitions, wrong attempts, reload and replay economy", () => {
  let s = fresh();
  assert.equal(begin(s, 1), false);
  assert.equal(purchase(s, 0), false);
  for (let i = 0; i < 3; i++) {
    assert.ok(begin(s, i));
    assert.throws(() => submit(s, 1, 1));
    assert.equal(submit(s, 0, cases[i].choices[0]), false);
    assert.ok(submit(s, 0, cases[i].choices[1]));
    s = restore(JSON.stringify(s));
    assert.equal(s.active.step, 1);
    assert.equal(submit(s, 1, (win[i] + 1) % 3), false);
    assert.ok(submit(s, 1, win[i]));
    s = restore(JSON.stringify(s));
    assert.equal(s.active.step, 2);
    assert.equal(submit(s, 2, (i + 1) % 3), false);
    assert.ok(submit(s, 2, i));
    assert.equal(s.completed, i + 1);
    assert.equal(s.mistakes[i], 3);
    assert.equal(s.active, null);
  }
  assert.deepEqual(stats(s), {
    level: 4,
    role: "值班负责人",
    xp: 300,
    cash: 300,
    rep: 30,
  });
  for (let i = 0; i < 3; i++) {
    assert.ok(purchase(s, i));
    assert.equal(purchase(s, i), false);
  }
  assert.equal(stats(s).cash, 20);
  begin(s, 0);
  submit(s, 0, 50);
  submit(s, 1, 1);
  submit(s, 2, 0);
  assert.equal(stats(restore(JSON.stringify(s))).cash, 20);
});
test("malformed saves, duplicates and unearned currency fail closed", () => {
  for (const raw of ["undefined", "null", "{}", "false", "[1]"])
    assert.throws(() => restore(raw));
  for (const change of [
    { audio: 1 },
    { completed: 9 },
    { completed: "3" },
    { bought: [0] },
    { completed: 3, bought: [1, 1] },
    { active: { id: 2, step: 0 } },
    { active: { id: 0, step: 1, value: 49 } },
    { active: { id: 0, step: 2, value: 50, patch: 0 } },
  ])
    assert.throws(() => restore(JSON.stringify({ ...fresh(), ...change })));
});
const permute = (xs) =>
  xs.length
    ? xs.flatMap((x) =>
        permute(xs.filter((y) => y !== x)).map((row) => [x, ...row]),
      )
    : [[]];
test("bonus accepts unique repair in each reachable domain", () => {
  const all = [
    [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ],
    permute([0, 1, 2]),
    [
      [0, 1, 2, 3],
      [1, 0, 2, 3],
      [1, 2, 0, 3],
      [1, 2, 3, 0],
    ],
  ];
  const solutions = [
    [1, 0],
    [0, 1, 2],
    [0, 1, 2, 3],
  ];
  all.forEach((list, i) =>
    assert.deepEqual(
      list.filter((v) => inspectLab(i, v).every((t) => t.pass)),
      [solutions[i]],
    ),
  );
});
test("patch comparator detects only supported equality changes", () => {
  const d = (before, after) => boundary({ before, after });
  assert.equal(d("return price > 50", "return price >= 50").n, 50);
  assert.equal(d("x <= -2", "x < -2").added, false);
  for (const [x, y] of [
    ["a > 1", "b >= 1"],
    ["a > 1", "a >= 2"],
    ["x > 1", "x <= 1"],
    ["a > 1", "a >= 1 && run()"],
    ["ab()", "eval()"],
  ])
    assert.equal(d(x, y), null);
});

test("ambiguous leading zeros and multiline return fall back to recall", () => {
  for (const raw of ["010", "-010", "00", "000000"]) {
    assert.equal(
      boundary({
        before: "return x > " + raw + ";",
        after: "return x >= " + raw + ";",
      }),
      null,
    );
  }
  assert.equal(
    boundary({ before: "return\nx > 3", after: "return\nx >= 3" }),
    null,
  );
  assert.equal(boundary({ before: "x > 0", after: "x >= 0" }).n, 0);
});
