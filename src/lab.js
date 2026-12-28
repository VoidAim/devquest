import { btn } from "./ui.js";
import { icon } from "./icons.js";
import { cases } from "./cases.js";

// A self-contained exercise. Input is an integer choice or a permutation,
// never an expression to evaluate.
const labs = [
  {
    task: "直接修改两个比较符。订单满 50 元包邮，库存大于零才可售。",
    start: [0, 1],
  },
  {
    task: "把操作排成安全顺序。从第 1 层开始校验，只有全部成功才可以替换正在显示的文件。",
    start: [2, 0, 1],
    steps: [
      "按实际深度校验输入",
      "分析新文件，产生候选结果",
      "一起替换活动对象和界面",
    ],
  },
  {
    task: "把“写入完成”移到唯一能安全拦截下一次请求的位置。写入已经发起，三次读取依次进行，内容都相同。",
    start: [1, 2, 3, 0],
    steps: ["写入完成", "读取 1 完成", "读取 2 完成", "读取 3 完成"],
  },
];
let lab;
export function openLab(id) {
  lab = { id, values: [...labs[id].start] };
}
export function inspectLab(id, values) {
  const rows = [];
  const test = (k, x, y) =>
    rows.push({ k, pass: x === y, actual: x, expected: y });
  if (id === 0) {
    for (const n of [49.99, 50, 50.01])
      test(
        `实付 ${n} 元`,
        (values[0] ? n >= 50 : n > 50) ? "免邮" : "收费",
        n < 50 ? "收费" : "免邮",
      );
    for (const n of [0, 1])
      test(
        `库存 ${n} 件`,
        (values[1] ? n >= 0 : n > 0) ? "可售" : "缺货",
        n === 0 ? "缺货" : "可售",
      );
  } else if (id === 1) {
    // A stop in operation 0 or 1 must leave A unchanged.
    for (const stop of [0, 1, -1]) {
      let active = "A",
        ready = false,
        valid = false;
      for (const op of values) {
        if (op === stop) break;
        if (op === 0) valid = true;
        if (op === 1) ready = valid;
        if (op === 2) active = ready ? "B" : "未就绪";
      }
      test(
        stop === 0 ? "深度不合法" : stop === 1 ? "分析抛错" : "正常导入",
        active,
        stop === -1 ? "B" : "A",
      );
    }
  } else {
    const n = values.indexOf(0);
    test("写入后连续完成", 3 - n + " 次", "3 次");
    test("第 4 次读取", n === 0 ? "拦截" : "不干预", "拦截");
  }
  return rows;
}
export function labPanel() {
  const { id, values: v, result } = lab,
    l = labs[id];
  const codeLine = (n, name, num) =>
    `<div class="expr"><span>${name}</span>${btn("op:" + n, v[n] ? "≥" : ">", "op", `aria-label="切换${name} 比较符"`)}<span>${num}</span><small>${n ? "可售" : "包邮"}</small></div>`;
  return `<section class="page lab"><h1>手动修复 · ${cases[id].title}</h1><p>${l.task}</p>
 ${
   id === 0
     ? codeLine(0, "total", 50) + codeLine(1, "units", 0)
     : v
         .map((n, i) => {
           const canMove = id === 1 || n === 0;
           return `<div class="item"><span>${i + 1}</span><b>${l.steps[n]}</b>${canMove ? btn("up:" + i, "↑", "soft", `aria-label="上移${l.steps[n]}" ${!i ? "disabled" : ""}`) + btn("down:" + i, "↓", "soft", `aria-label="下移${l.steps[n]}" ${i === v.length - 1 ? "disabled" : ""}`) : ""}</div>`;
         })
         .join("")
 }
 ${
   result
     ? `<table><thead><tr><th>测试</th><th>预期</th><th>实际</th></tr></thead><tbody>${result.map((t) => `<tr><td>${t.k}</td><td>${t.expected}</td><td class="${t.pass ? "green" : "red"}">${t.actual} ${icon(t.pass ? "check" : "close", 14)}</td></tr>`).join("")}</tbody></table>
 <div role="status" class="feedback ${result.every((x) => x.pass) ? "good" : "bad"}">${result.every((x) => x.pass) ? "手动修复通过，已记录在事故档案。" : "还有用例未通过。调整上面的步骤，再试一次。"}</div>`
     : ""
 }
 <div class="choices">${btn("log", "返回档案", "soft")}${btn("judge", icon("run") + "运行测试", "primary")}</div></section>`;
}
export function labEvent(act, i, s) {
  const { id, values: v } = lab;
  if (act === "judge") {
    lab.result = inspectLab(id, v);
    if (lab.result.every((t) => t.pass)) s.badges[id] = true;
    return "judge";
  }
  lab.result = null;
  if (act === "op") v[i] = 1 - v[i];
  if (act === "up" || act === "down") {
    const j = i + (act === "up" ? -1 : 1);
    if (j >= 0 && j < v.length) {
      [v[i], v[j]] = [v[j], v[i]];
      return (j === 0 ? "down" : j === v.length - 1 ? "up" : act) + ":" + j;
    }
  }
  return act + ":" + i;
}
