// All models here consume short strings as data. No expression evaluator, type
// inference or call into the imported code. A card always describes its scope.
const truth = (yes) => (yes ? "真" : "假");
const literal = (x) => (x === null ? "None" : JSON.stringify(x));
const decimal = /^-?(?:0|[1-9]\d{0,6})$/;
const python = (file) => /\.py$/i.test(file);
const javascript = (file) => /\.(?:[cm]?[jt]s|[jt]sx)$/i.test(file);
const pyReserved = new Set(
  "False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield".split(
    " ",
  ),
);
const jsReserved = new Set(
  "await break case catch class const continue debugger default delete do else enum export extends finally for function if import in instanceof let new return super switch throw try typeof var void while with yield".split(
    " ",
  ),
);
function identifier(s, file) {
  if (
    !/^[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*$/.test(s) ||
    /^(?:null|true|false|undefined|NaN|Infinity|None|True|False)\b/.test(s)
  )
    return false;
  const parts = s.split(".");
  return javascript(file)
    ? !jsReserved.has(parts[0])
    : parts.every((p) => !pyReserved.has(p));
}

function question(kind, label, prompt, choices, answer, feedback, lesson) {
  return {
    kind,
    label,
    prompt,
    choices,
    answer,
    feedback,
    explanation: [feedback[answer], lesson].filter(Boolean).join(" "),
  };
}

// Keep the original comparison probe for callers that only want off-by-one edits.
export function boundary(d) {
  const rule =
    /^(?:return\s+)?([a-zA-Z_][a-zA-Z_0-9]*)\s*(>=|<=|>|<)\s*(-?(?:0|[1-9]\d{0,6}));?$/;
  if (/[\r\n\u2028\u2029]/.test(d.before + d.after)) return null;
  const a = d.before.trim().match(rule),
    b = d.after.trim().match(rule);
  if (
    !a ||
    !b ||
    !identifier(a[1], d.file) ||
    /^return\s/.test(a[0]) !== /^return\s/.test(b[0]) ||
    a[1] !== b[1] ||
    a[3] !== b[3] ||
    a[2][0] !== b[2][0] ||
    a[2] === b[2]
  )
    return null;
  const n = Number(a[3]);
  return {
    name: a[1],
    n,
    choices: [n - 1, n, n + 1],
    added: b[2].length === 2,
  };
}

const probes = (n) => [n - 1, n, n + 1];
function witness(
  kind,
  label,
  prompt,
  domain,
  before,
  after,
  lesson,
  describe = (x) => "为" + truth(x),
) {
  // Select one distinguishing input and two controls. Suppress the question
  // entirely if the predicates agree or we cannot produce two distinct controls.
  const rows = [...new Set(domain)].map((x) => ({
    x,
    a: before(x),
    b: after(x),
  }));
  const changed = rows.find((r) => r.a !== r.b);
  const controls = rows.filter((r) => r.a === r.b);
  if (!changed || controls.length < 2) return null;
  const selected = [controls[0], changed, controls[1]];
  return question(
    kind,
    label,
    prompt,
    selected.map((r) => literal(r.x)),
    1,
    selected.map(
      ({ x, a, b }) =>
        `代入 ${literal(x)}，旧版${describe(a)}，新版${describe(b)}。`,
    ),
    lesson,
  );
}

// A single new guard can be useful without an old counterpart. Require all
// three predicted results in input order, including both outcomes.
function predict(label, name, domain, test, lesson) {
  const unique = [...new Set(domain)];
  const inputs = unique.slice(0, 3);
  if (inputs.length === 3 && inputs.every((x) => test(x) === test(inputs[0]))) {
    const alternative = unique.find((x) => test(x) !== test(inputs[0]));
    if (alternative !== undefined) inputs[2] = alternative;
  }
  const outcomes = inputs.map(test);
  if (inputs.length < 3 || new Set(outcomes).size < 2) return null;
  const sequence = (flipped) =>
    outcomes.map((v, i) => truth(i === flipped ? !v : v)).join("、");
  const explain = (i) =>
    `${name} = ${literal(inputs[i])} 时结果为${truth(outcomes[i])}。`;
  return question(
    "guard",
    label,
    `只看新行。将 ${name} 依次替换为 ${inputs.map(literal).join("、")}，条件的真值按顺序是哪一组？`,
    [sequence(0), sequence(-1), sequence(1)],
    1,
    [explain(0), inputs.map((_, i) => explain(i)).join(""), explain(1)],
    lesson,
  );
}

const comparisons = {
  ">": (a, b) => a > b,
  "<": (a, b) => a < b,
  ">=": (a, b) => a >= b,
  "<=": (a, b) => a <= b,
  "==": (a, b) => a === b,
  "!=": (a, b) => a !== b,
  "===": (a, b) => a === b,
  "!==": (a, b) => a !== b,
};
function condition(line, file) {
  if (python(file)) return line.match(/^(?:if|elif)\s+(.+):$/)?.[1];
  if (javascript(file)) {
    return line.match(
      /^if\s*\((.+)\)\s*(?:\{?|(?:return(?:\s+[^;]+)?|break|continue);)$/,
    )?.[1];
  }
}
function predicate(body, file) {
  const num = body.match(/^([\w.]+)\s*(>=?|<=?|===?|!==?)\s*(-?\d+)$/);
  if (
    num &&
    identifier(num[1], file) &&
    decimal.test(num[3]) &&
    (num[2].length !== 3 || javascript(file))
  ) {
    const n = Number(num[3]);
    return {
      name: num[1],
      values: probes(n),
      number: true,
      test: (x) => comparisons[num[2]](x, n),
    };
  }
  if (!python(file)) return null;
  const empty = body.match(/^([\w.]+)\s+is\s+(not\s+)?None$/);
  if (empty && identifier(empty[1]))
    return {
      name: empty[1],
      values: [null, 0, 1],
      test: (x) => (x === null) !== !!empty[2],
    };
  const bare = body.match(/^(not\s+)?([\w.]+)$/);
  if (bare && identifier(bare[2]))
    return {
      name: bare[2],
      values: [null, 0, 1],
      test: (x) => Boolean(x) !== !!bare[1],
    };
  const members = body.match(/^([\w.]+)\s+(not\s+)?in\s+(\(.*\)|\[.*\])$/);
  if (members && identifier(members[1])) {
    const raw = members[3].slice(1, -1);
    // (1) is a scalar, not a one-element tuple.
    if (members[3].startsWith("(") && !raw.includes(",")) return null;
    const tokens = raw
      .replace(/,\s*$/, "")
      .split(",")
      .map((s) => s.trim());
    if (!tokens.every((x) => x === "None" || decimal.test(x))) return null;
    const values = tokens.map((x) => (x === "None" ? null : Number(x)));
    return {
      name: members[1],
      values: [...values, 0, 1, -1],
      test: (x) => values.includes(x) !== !!members[2],
    };
  }
  return null;
}

function compareConditions(a, b, file) {
  const old = predicate(a, file),
    next = predicate(b, file);
  if (!next) return null;
  if (!a)
    return predict(
      "分支预测",
      next.name,
      next.values,
      next.test,
      "逐项检验，不调用函数体。",
    );
  if (!old || old.name !== next.name) return null;
  const integers = old.number || next.number;
  const domain = [...old.values, ...next.values, -2, -1, 0, 1, 2].filter(
    (x) => x !== null || !integers,
  );
  return witness(
    integers ? "boundary" : "truth",
    integers ? "整数边界" : "条件变化",
    `只看条件，${old.name} 取下列哪个${integers ? "整数" : "值"}时，前后真值不同？`,
    domain,
    old.test,
    next.test,
    integers
      ? "用这个输入做回归测试，可以区分两版条件。"
      : / in\s/.test(a + b)
        ? "in 判断值是否属于所列集合，not in 判断它是否不属于集合。"
        : "在 Python 中，0 和 None 都是假值，但 0 不是 None。",
  );
}

function range(line) {
  const loop = line.match(/^for\s+([a-zA-Z_]\w*)\s+in\s+range\(([^()]+)\):$/);
  if (!loop || !identifier(loop[1])) return null;
  const parts = loop[2].split(",").map((s) => s.trim());
  if (parts.length > 3 || !parts.every((x) => decimal.test(x))) return null;
  if (parts.length === 1) parts.unshift("0");
  const [start, stop, step = 1] = parts.map(Number);
  if (!step) return null;
  return {
    name: loop[1],
    values: [
      stop,
      stop - step,
      start,
      start + step,
      start - step,
      ...probes(stop),
    ],
    test: (x) =>
      (step > 0 ? start <= x && x < stop : start >= x && x > stop) &&
      (x - start) % step === 0,
  };
}
function rangeQuestion(before, after) {
  const a = range(before),
    b = range(after);
  if (!a || !b || a.name !== b.name) return null;
  return witness(
    "range",
    "循环边界",
    `只看 Python 的 range，不考虑中途退出。下列哪个整数只在其中一版赋给 ${a.name}？`,
    [...a.values, ...b.values],
    a.test,
    b.test,
    "range 从起点按步长前进，终点本身不计入。",
    (included) => (included ? "会取到这个值" : "不会取到这个值"),
  );
}

function assertion(line) {
  const unit = line.match(
    /^self\.(assertTrue|assertFalse|assertIsNone|assertIsNotNone)\((.+)\)$/,
  );
  if (!unit) return null;
  const test = {
    assertTrue: (x) => Boolean(x),
    assertFalse: (x) => !x,
    assertIsNone: (x) => x === null,
    assertIsNotNone: (x) => x !== null,
  }[unit[1]];
  return { arg: unit[2], test };
}
function assertQuestion(before, after) {
  const a = assertion(before),
    b = assertion(after);
  if (!a || !b || a.arg !== b.arg) return null;
  const arg = a.arg.match(/^([\w.]+)(?:\(([\w.-]*)\))?$/);
  if (
    !arg ||
    !identifier(arg[1]) ||
    (arg[2] && !identifier(arg[2]) && !decimal.test(arg[2]))
  )
    return null;
  return witness(
    "assertion",
    "测试强度",
    `设 ${a.arg} 的值可以替换。哪个值会让这两条 unittest 断言一条通过、另一条失败？`,
    [null, 0, 1, 2, -1],
    a.test,
    b.test,
    "assertTrue 和 assertFalse 检查真值，assertIsNone 和 assertIsNotNone 检查对象是否为 None。",
    (pass) => (pass ? "断言通过" : "断言失败"),
  );
}

function optionalArgument(before, after) {
  // Compare call shapes without guessing the callable's signature or behavior.
  const call =
    /^([A-Za-z_][\w.]*\s*=\s*)?([A-Za-z_][\w.]*\()?([A-Za-z_][\w.]*)\((?:([A-Za-z_]\w*)\s*=\s*(True|False|None|-?\d+))?\)(\)?)$/;
  const a = before.match(call),
    b = after.match(call);
  if (
    !a ||
    !b ||
    a[4] ||
    !b[4] ||
    ![1, 2, 3, 6].every((i) => a[i] === b[i]) ||
    !!a[2] !== !!a[6] ||
    (a[1] && !identifier(a[1].split("=")[0].trim())) ||
    // Replacing both calls would also require a positional argument.
    (a[2] && (!identifier(a[2].slice(0, -1)) || a[2].slice(0, -1) === a[3])) ||
    !identifier(a[3]) ||
    !identifier(b[4]) ||
    b[4] === "__debug__" ||
    (/^-?\d/.test(b[5]) && !decimal.test(b[5]))
  )
    return null;
  const key = b[4];
  return question(
    "keyword",
    "调用兼容",
    `只看最内层的 ${a[3]} 调用。用普通 Python 函数替代它，不绑定 self。哪个签名同时支持新旧两次调用？`,
    ["def stub():", `def stub(*, ${key}=None):`, `def stub(*, ${key}):`],
    1,
    [
      `新版传入了 ${key}，空参数列表不接受它。`,
      `旧版省略 ${key} 时使用默认值，新版显式传参也能绑定。`,
      `这里 ${key} 必填，旧调用没有提供。`,
    ],
    "只检查参数绑定，不推断原函数的行为。",
  );
}

function missingAttribute(before, after) {
  const a = before.match(/^if ([A-Za-z_]\w*)\.([A-Za-z_]\w*):$/);
  const b = after.match(
    /^if getattr\(([A-Za-z_]\w*),\s*(['"])([A-Za-z_]\w*)\2,\s*None\):$/,
  );
  if (
    !a ||
    !b ||
    a[1] !== b[1] ||
    a[2] !== b[3] ||
    !identifier(a[1]) ||
    !identifier(a[2]) ||
    a[2].startsWith("__")
  )
    return null;
  return question(
    "attribute",
    "缺失属性",
    `设 ${a[1]} 是普通 Python 对象，没有 ${a[2]} 属性，也没有自定义属性查找。两次判断会怎样？`,
    ["两版都进入分支", "旧版抛出异常，新版跳过分支", "两版都跳过分支"],
    1,
    [
      "缺失属性不会自动变成真值。",
      "直接取缺失属性抛出 AttributeError，getattr 返回默认值 None，条件为假。",
      "旧版在判断真假前就会因属性缺失抛出异常。",
    ],
  );
}

// Ask about the order of evaluation using hypothetical truth values. Restrict
// shapes so the operator can't be part of a string, comment or nested group.
function shortCircuit(body, file) {
  const match = body.match(python(file) ? /\s+(and|or)\s+/ : /(&&|\|\|)/);
  if (!match) return null;
  const op = match[1];
  const terms = body
    .split(op === "and" ? /\s+and\s+/ : op === "or" ? /\s+or\s+/ : op)
    .map((s) => s.trim());
  if (
    terms.length < 2 ||
    terms.length > 3 ||
    terms.some((t) => !simpleTerm(t, file)) ||
    new Set(terms.map((term) => term.replace(/^(!|not )/, ""))).size !==
      terms.length
  )
    return null;
  const and = op === "&&" || op === "and";
  const stop = !and;
  const values = terms.map((_, i) => (i === terms.length - 2 ? stop : !stop));
  const last = terms.length - 1;
  const outcome = (n, b) => `求值 ${n} 项，结果为${truth(b)}`;
  return question(
    "logic",
    "短路求值",
    `只推演新行的 ${op}。假设各项的结果依次是${values.map(truth).join("、")}（已含否定），实际会怎样？`,
    [outcome(terms.length, stop), outcome(last, stop), outcome(last, !stop)],
    1,
    [
      `第 ${last} 项已经确定结果，后面的项不会求值。`,
      `第 ${last} 项为${truth(stop)}，${op} 到这里就可以停止。`,
      `${op} 遇到第一个${truth(stop)}值，结果就是${truth(stop)}。`,
    ],
    "这里只推演求值顺序，不预测原程序的输入。",
  );
}
function simpleTerm(term, file) {
  const shape = term.match(
    /^(?:(not |!|typeof ))?([\w.]+)(?:\((?:[\w.]+|"[^"&|]*")?\)|\s+(===?|!==?|is(?: not)?)\s+(?:[\w.]+|"[A-Za-z]+"))?$/,
  );
  if (!shape || !identifier(shape[2], file)) return false;
  const [, prefix, , operator] = shape;
  if (python(file))
    return (!prefix || prefix === "not ") && !["===", "!=="].includes(operator);
  return prefix !== "not " && !operator?.startsWith("is");
}

export function reasoning(card) {
  const { file = "", before, after } = card;
  if (
    /[\r\n\u2028\u2029]/.test(before + after) ||
    before.length > 160 ||
    after.length > 160
  )
    return null;
  const a = before.trim(),
    b = after.trim();
  if (!b || (!python(file) && !javascript(file))) return null;
  if (a && boundary(card))
    return compareConditions(
      a.replace(/^return\s+/, "").replace(/;$/, ""),
      b.replace(/^return\s+/, "").replace(/;$/, ""),
      file,
    );
  if (python(file) && a) {
    const pair =
      rangeQuestion(a, b) ??
      assertQuestion(a, b) ??
      optionalArgument(a, b) ??
      missingAttribute(a, b);
    if (pair) return pair;
  }
  const old = condition(a, file),
    next = condition(b, file);
  if (next) {
    if (!a && javascript(file) && identifier(next.replace(/^!/, ""), file)) {
      const inverted = next.startsWith("!");
      const name = next.replace(/^!/, "");
      const length = name.endsWith(".length");
      return predict(
        "分支预测",
        name,
        length ? [0, 1, 2] : ["", 0, []],
        (x) => Boolean(x) !== inverted,
        length
          ? "长度为 0 时是假值，长度为 1 或 2 时是真值。"
          : "在 JavaScript 中，空字符串和 0 为假，空数组为真。",
      );
    }
    if (!a || old)
      return (
        compareConditions(old || "", next, file) ?? shortCircuit(next, file)
      );
    return null;
  }
  if (a.startsWith("return ") && b.startsWith("return ")) {
    return compareConditions(
      a.slice(7).replace(/;$/, ""),
      b.slice(7).replace(/;$/, ""),
      file,
    );
  }
  return null;
}

export function questionFor(card) {
  const q = reasoning(card);
  if (q) return q;
  return question(
    "recall",
    "片段记忆",
    "回忆刚才的差异，哪一段是提交后的版本？",
    [card.before, card.after],
    1,
    ["这是删除的片段，可以重新走读再试。", "这段与提交后的代码相符。"],
  );
}
