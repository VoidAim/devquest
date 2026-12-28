// Bounded, executable models. These deliberately model one fault at a time.
// scripts/verify-lineage.mjs compares them against pinned upstream behavior.
const shop =
  "https://github.com/VoidAim/greenflip/blob/42c203439c64238229181f6816721cdbdd792f9e/greenflip/demo.py#L10-L87";
const loop =
  "https://github.com/VoidAim/loopquench/commit/0b1af2d8840932563f5348eb753d560c5bbca6fa";
export const people = [
  ["你", "实习工程师"],
  ["小林", "客服专员"],
  ["阿哲", "后端工程师"],
  ["夏姐", "技术主管"],
];
export const cases = [
  {
    title: "消失的包邮",
    clock: "23:47",
    who: 1,
    icon: "box",
    team: "商城 · 结算服务",
    line: "有位顾客买了刚好 50 元的东西，怎么还收了 6 元运费？刚才的测试明明全过了……",
    task: "找到一笔能让两个版本算出不同运费的订单。",
    prompt: "模拟下单金额",
    unit: "元",
    description:
      "今晚的需求是修改库存。对照需求和代码，找出测试没有覆盖的那一笔订单。",
    choices: [49, 50, 51],
    labels: ["49 元", "50 元", "51 元"],
    evidence: [
      [
        "需求单",
        "活动规则",
        "实付满 50 元免运费，不满收 6 元。\n库存只剩 1 件时，用户依然可以买走最后一件。",
      ],
      [
        "版本差异",
        "shop.py",
        "- return total >= 50\n+ return total > 50\n\n- return units > 1\n+ return units > 0",
      ],
      [
        "测试记录",
        "tests/test_shop.py",
        "- assertTrue(ships_free(50))\n+ assertTrue(ships_free(51))\n+ assertTrue(in_stock(1))\n\n✓ 新版启用的测试全部通过",
      ],
    ],
    hint: "我又查了两张订单，49 元和 51 元的运费都没问题。你看一下测试里改掉的数字？",
    fixTask: "恢复包邮规则，同时保留本次库存修复。",
    fixes: [
      [
        "回滚整个文件",
        "total >= 50   ·   units > 1",
        "包邮恢复了，可最后一件商品又买不了了。",
      ],
      [
        "只改包邮判断，补回边界测试",
        "total >= 50   ·   units > 0",
        "保留最后一件库存可售，并且重新覆盖了刚好达标的订单。",
      ],
      [
        "只把包邮测试换回 50 元",
        "total > 50    ·   units > 0",
        "测试会揭示问题，但订单实际收取的运费还没改。",
      ],
    ],
    follow:
      "下周活动改成了“实付满 80 元包邮”。测试预算只够加一组，你会选哪一组来同时防住门槛过高和过低？",
    answers: ["79、80、81 元", "81、82、83 元", "78、79、81 元"],
    key: 0,
    fail: "门槛下方、恰好等于和门槛上方都需要覆盖。缺了等号所在的金额，原来的故障就可能再次溜走。",
    takeaway:
      "测试输入从 50 变成 51，刚好绕开了等号。用旧用例检查新实现，再为新需求保留回归测试。",
    skill: "边界值分析",
    source: shop,
    attribution: "Greenflip 内置虚构商店 · 规则改编",
    cash: 60,
    reputation: 5,
  },
  {
    title: "错位的存档",
    clock: "01:13",
    who: 3,
    icon: "disk",
    team: "工作台 · 本地存储",
    line: "屏幕上还是 A 文件，可重新打开时却成了 B。能查一下，是导入还是保存出了问题吗？",
    task: "导入 B，找到标题仍为 A、保存对象却变成 B 的临界深度。",
    prompt: "文件 B 的嵌套层数",
    unit: "层",
    description:
      "已打开 A，接着导入 B 并点击保存。用不同的嵌套深度观察屏幕和实际写入对象。",
    choices: [49, 50, 51],
    labels: ["49 层", "50 层", "51 层"],
    evidence: [
      [
        "操作记录",
        "本机 01:09",
        "01:09:12  打开 A，显示 A\n01:09:16  选择 B，导入时抛出异常\n01:09:17  标题仍为 A，确认保存\n01:09:22  刷新后读到了 B",
      ],
      [
        "调用顺序",
        "web/app.js · 简化",
        "validate(args, 0)\nactive = file\nreport = analyze([tool, args])\nrender(report)\n\n// 单击保存时\nsave(active)",
      ],
      [
        "深度限制",
        "src/normalize.js · 简化",
        "if (depth > 50) throw Error()\n\n参数从第 0 层开始校验。\n分析时外面多包一层数组，深度额外加 1。",
      ],
    ],
    hint: "导入开始时先算一次深度，分析时又多包了一层。想想哪种输入会通过第一次检查，却过不了第二次。",
    fixTask: "让可见文件和将要保存的文件始终一致。",
    fixes: [
      [
        "忽略分析错误，保留当前选择",
        "active = file → tryAnalyze()",
        "忽略异常没有撤销选择。保存操作仍指向没有显示的文件。",
      ],
      [
        "把所有深度上限提高到 51",
        "limit = 51 → active = file → analyze()",
        "临界点被推迟了一层，换一个输入同样会错存。",
      ],
      [
        "统一深度校验，分析成功再切换",
        "validate(args, 1) → analyze() → activate()",
        "先验证完整输入，并在成功后一起切换显示内容和活动对象。",
      ],
    ],
    follow:
      "现在文件 C 深度合法，但分析器因未知字段报错。用户关闭提示后直接点保存，应该保存哪一份？",
    answers: ["刚选中的 C", "仍然显示的原文件", "新建空文件替代原文件"],
    key: 1,
    fail: "选中文件只代表开始尝试导入。结果可展示之前，不能让保存按钮指向新文件。",
    takeaway:
      "一个文件要通过完整分析后才能成为当前文件。失败时，标题、内存中的活动对象和可保存对象必须一致。",
    skill: "状态一致性",
    source: loop,
    attribution: "LoopQuench · 真实修复 0b1af2d",
    cash: 90,
    reputation: 10,
  },
  {
    title: "第四次读取",
    clock: "03:26",
    who: 2,
    icon: "chip",
    team: "自动化 · 读取保护",
    line: "保护器又把读取拦下来了。文件刚刚写完，机器人却一直拿着旧内容。麻烦你查查调用顺序！",
    task: "调整写入完成时刻，让旧保护器拦住一次本应重新判断的读取。",
    prompt: "写入完成时刻",
    unit: "",
    description:
      "同一个文件，三次读取的文本相同。写入早已发起，但完成时间可以移动。第 4 次请求紧跟其后。",
    choices: [0, 3],
    labels: ["第 1 读之前", "第 3 读之后"],
    evidence: [
      [
        "策略文档",
        "Read · 串行任务",
        "连续 3 次相同的完整读取，才可拦下第 4 次。\n如有写入覆盖了这段时间，保护器不应干预，交由宿主判断。",
      ],
      [
        "监控记录",
        "按请求发起时间排列",
        "00 Write  /price    完成时间待核\n01 Read   /price    “原价”\n02 Read   /price    “原价”\n03 Read   /price    “原价”\n04 Read   /price    等待判断",
      ],
      [
        "旧逻辑",
        "src/guard.js · 简化",
        "pairByStartOrder(events)\nlast = completedReads.slice(-3)\nif (same(last)) deny()\n\n// 写入按发起顺序排在三次读取之前",
      ],
    ],
    hint: "我翻了日志，Write 的发起时间很早。发起和完成是两个时刻，文件究竟什么时候才可能改变？",
    fixTask: "既要保留串行保护，也要允许写入后的必要刷新。",
    fixes: [
      [
        "核对三次读取和此前操作的完成时间",
        "previous.end < firstRead.start",
        "检查实际完成顺序，重叠的写入会使证据不足，守卫不干预。",
      ],
      [
        "只要之前写过文件就不再干预",
        "if (hasWrite) return {}",
        "这样会把正常的串行保护也关掉。已经结束的写入无需永久影响后续判断。",
      ],
      [
        "只检查三次读取之间是否重叠",
        "read1.end < read2.start < read3.start",
        "三个读取可以彼此串行，同时和另一个较早发起的写入重叠。",
      ],
    ],
    follow:
      "换一个顺序。写入先发起，在第 2 读与第 3 读之间才完成。三次读到相同文本，第 4 次请求应怎么处理？",
    answers: ["直接拦截", "替用户批准读取", "不干预，交给宿主判断"],
    key: 2,
    fail: "即使文本相同，写入完成也会打断连续证据。守卫没有替用户批准操作的权限。",
    takeaway:
      "启动顺序和完成顺序并不等价。任何跨入观察窗口的写入，都可能使先前读取失效。证据不足就让宿主决定。",
    skill: "并发时序",
    source: loop,
    attribution: "LoopQuench · 真实修复 0b1af2d",
    cash: 150,
    reputation: 15,
  },
];

// Executable models use stable, explicit identifiers for each repair candidate.
export function shipping(total, patch = -1) {
  const free = patch === 0 || patch === 1 ? total >= 50 : total > 50;
  return { fee: free ? 0 : 6, stock: 1 > (patch === 0 ? 1 : 0) };
}
export function importing(depth, patch = -1, analysisError = false) {
  const limit = patch === 1 ? 51 : 50;
  let shown = "A",
    saved = "A",
    stage = "校验拒绝";
  if (depth + (patch === 2 ? 1 : 0) <= limit) {
    if (patch !== 2) saved = "B";
    if (depth + 1 > limit || analysisError) stage = "分析失败";
    else {
      shown = "B";
      saved = "B";
      stage = "成功";
    }
  }
  return { shown, saved, stage };
}
export function guarding(end, patch = -1, same = true) {
  if (!same || patch === 1) return false;
  // all three reads are serial, the earlier writing call can cross into them
  return patch === 0 ? end < 1 : true;
}
export function probe(id, v) {
  if (!cases[id]?.choices.includes(v)) throw Error("无效实验参数");
  if (id === 0) {
    const prev = v >= 50 ? 0 : 6,
      current = shipping(v).fee;
    return {
      hit: current !== prev,
      rows: [
        ["订单实付", v + " 元"],
        ["昨晚的运费", prev + " 元"],
        ["上线后运费", current + " 元"],
      ],
      msg:
        current === prev
          ? "新旧运费一致。再试一笔刚好踩在活动门槛上的订单。"
          : "刚好满足门槛，却多收了 6 元。测试把金额改为了 51 元，漏过了这个错误。",
    };
  }
  if (id === 1) {
    const { shown, saved, stage } = importing(v);
    return {
      hit: shown !== saved,
      rows: [
        ["导入 B", stage],
        ["屏幕标题", shown + ".json"],
        ["实际保存", saved + ".json"],
      ],
      msg:
        shown !== saved
          ? "分析时多出一层，界面未刷新，保存对象已被切走。"
          : v < 50
            ? "两次检查都通过了。试试再加一层。"
            : "第一步就被拒绝。试试少一层，看看分析器如何处理。",
    };
  }
  const old = guarding(v),
    safe = guarding(v, 0);
  return {
    hit: old !== safe,
    rows: [
      ["写入完成", v ? "读 3 后" : "读 1 前"],
      ["旧保护器", "拦截"],
      ["策略要求", safe ? "拦截" : "不干预"],
    ],
    msg: safe
      ? "写入已经结束，三次读取构成了完整证据。把写入结束事件往后移。"
      : "最后一次读完才写入。此时相同的三次读取已经过期，旧保护器却依然拦截。",
  };
}
export function regress(id, p) {
  if (!cases[id]?.fixes[p]) throw Error("无效补丁");
  let rows = [];
  const check = (label, value, expected) =>
    rows.push({
      label,
      value: String(value),
      expected: String(expected),
      pass: value === expected,
    });
  if (id === 0) {
    for (const total of [49, 50, 51])
      check(
        total + " 元订单运费",
        shipping(total, p).fee + " 元",
        total < 50 ? "6 元" : "0 元",
      );
    check("剩余 1 件库存", shipping(50, p).stock ? "可售" : "缺货", "可售");
  } else if (id === 1) {
    for (const n of [49, 50, 51]) {
      const r = importing(n, p);
      check(
        "嵌套 " + n + " 层 · 显示 / 保存",
        r.shown + " / " + r.saved,
        n === 49 ? "B / B" : "A / A",
      );
    }
    const r = importing(20, p, true);
    check("分析器异常 · 显示 / 保存", r.shown + " / " + r.saved, "A / A");
  } else {
    for (const n of [0, 2, 3])
      check(
        ["写完再读", "", "读 2 后写完", "读 3 后写完"][n],
        guarding(n, p) ? "拦截" : "不干预",
        n === 0 ? "拦截" : "不干预",
      );
    check("返回内容变化", guarding(0, p, false) ? "拦截" : "不干预", "不干预");
  }
  return rows;
}
