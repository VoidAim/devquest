import { listCommits, commitDiff, makeDrill } from "./repo.js";
import { esc, btn, link, code } from "./ui.js";
import { icon, sprite } from "./icons.js";
const sample = "https://github.com/VoidAim/loopquench";
const local =
  "--- a/shop.py\n+++ b/shop.py\n@@ -1,2 +1,2 @@\n def ships_free(total):\n-    return total > 50\n+    return total >= 50\n";
let r = {};
let request;
export function leaveRepo() {
  request?.abort();
  request = null;
  r = {};
}
const primary = (id, s) => btn(id, s + icon("arrow"), "primary");
const error = () =>
  r.error ? `<p role="alert" class="warning">${esc(r.error)}</p>` : "";
export function boundary(d) {
  // Allowlisted single literal comparison. Never interpret source as JavaScript.
  const rule =
    /^(?:return\s+)?([a-zA-Z_][a-zA-Z_0-9]*)\s*(>=|<=|>|<)\s*(-?(?:0|[1-9]\d{0,6}));?$/;
  if (/[\r\n]/.test(d.before + d.after)) return null;
  const a = d.before.trim().match(rule),
    b = d.after.trim().match(rule);
  if (
    !a ||
    !b ||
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
function start(diff, title, url) {
  const cards = makeDrill(diff);
  r = {
    cards,
    title,
    url,
    phase: "learn",
    round: 0,
    flips: cards.map(() => Math.random() > 0.5),
    errors: 0,
  };
}
export function repoPanel() {
  if (r.phase === "learn") {
    return `<section class="page practice"><h1>提交走读</h1><p>${esc(r.title)}</p><p>先看一遍变更，再合上差异做 ${r.cards.length} 道练习。只检验你对这些片段的记忆和判断。</p>
 ${r.cards
   .map(
     (d) =>
       `<article><b>${esc(d.file)} · L${d.line}</b>${d.context ? code(d.context) : ""}${code(
         d.before
           .split("\n")
           .map((l) => "- " + l)
           .concat(d.after.split("\n").map((l) => "+ " + l))
           .join("\n"),
       )}</article>`,
   )
   .join("")}
 <div class="choices">${btn("cancelRepo", "换一个补丁", "soft")}${primary("quiz", "合上差异，开始挑战")}</div></section>`;
  }
  if (r.phase === "test") {
    const d = r.cards[r.round],
      b = boundary(d),
      flipped = r.flips[r.round];
    const question = b
      ? `只考虑这次比较符变化，${esc(b.name)} 取哪个整数时，条件的真假会改变？`
      : "回忆这次提交，哪一段是提交后的版本？";
    const answers = b
      ? b.choices.map(String)
      : flipped
        ? [d.after, d.before]
        : [d.before, d.after];
    return `<section class="page practice">
 <h1>还原变更 · ${r.round + 1} / ${r.cards.length}</h1>
 <p>${esc(d.file)} · L${d.line}</p>
 ${b ? code("- " + d.before + "\n+ " + d.after) : d.context ? code(d.context) : ""}
 <h2>${question}</h2>
 <div class="options">${answers.map((a, i) => btn("guess:" + i, `<i>${String.fromCharCode(65 + i)}</i>${code(a)}`, "option", r.ok ? "disabled" : "")).join("")}</div>
 ${r.ok ? `<div class="feedback good"><b>通过</b> ${b ? `等于 ${b.n} 时，从${b.added ? "假变成真" : "真变成假"}。` : "与提交后的代码相符。"}</div>${primary("nextRepo", r.round + 1 === r.cards.length ? "查看结果" : "下一题")}` : error()}
 <div class="choices">${btn("study", "重新走读", "soft")}${btn("cancelRepo", "退出挑战", "plain")}</div>
 </section>`;
  }
  if (r.phase === "done")
    return `<section class="victory page">${sprite("cup", 50)}<h1>仓库挑战完成</h1>
 <p>${esc(r.title)}</p><h2>${r.cards.length} 题完成 · ${r.errors} 次未通过</h2>
 <p>只核对补丁片段，不证明功能正确。结果不计入主线奖励。</p>
 ${r.url ? link(r.url, "核对原提交") : ""}<div class="choices">${btn("room", "回到工位", "soft")}${primary("cancelRepo", "新挑战")}</div></section>`;
  if (r.loading)
    return `<section class="page practice" aria-live="polite"><h1>${r.loading}…</h1><p>${r.local ? "文件仅在本页处理。" : "仅匿名读取 GitHub，20 秒后超时。"}</p>${btn("cancelRepo", "取消", "soft")}</section>`;
  if (r.list)
    return `<section class="page practice"><h1>选择一次提交</h1><p>${esc(r.address)} · 最近 ${r.list.length} 条</p>
 ${error()}${r.list.map((c, i) => btn("commit:" + i, `<b>${c.id.slice(0, 7)}</b><span>${esc(c.title)}</span>${icon("next")}`, "commit")).join("")}
 ${btn("cancelRepo", "返回导入", "soft")}</section>`;
  return `<section class="page practice"><h1>仓库挑战</h1>
 <p>从真实变更里挑出最多 3 组短代码，先走读，再还原。遇到支持的数字边界变化，还能推算触发差异的输入。练习独立于主线。</p>
 <div class="tabs">${btn("online", "公开 GitHub 仓库", "tab", 'aria-pressed="' + !r.local + '"')}${btn("offline", "本地补丁", "tab", 'aria-pressed="' + !!r.local + '"')}</div>
 ${
   r.local
     ? `<p>在本地项目运行 <code>git diff HEAD~1 HEAD</code>，粘贴完整输出或选择 UTF-8 文件，最大 512 KiB。</p>
 <textarea id="diff" spellcheck="false" aria-label="本地补丁" placeholder="在这里粘贴 unified diff">${esc(r.text || "")}</textarea>
 <input id="file" type="file" accept=".patch,.diff,.txt" aria-label="选择补丁文件">
 <p>选中文件时优先读取文件。只在本页解析，不上传、不执行。</p>
 ${error()}<div class="choices">${btn("example", "填入包邮示例", "soft")}${primary("parse", "生成挑战")}</div>`
     : `<label for="repoURL">公开仓库地址</label><input id="repoURL" type="url" placeholder="${sample}" autocomplete="off" value="${esc(r.address || "")}">
 <p>点击读取时，会向 GitHub API 匿名请求最近 10 条提交及你选中的变更。不需要密钥。离开本页后练习内容清空。</p>
 ${error()}<div class="choices">${btn("try", "用 LoopQuench 试玩", "soft")}${primary("fetch", "读取提交")}</div>`
 }
 <p class="fine">请选有少量替换的提交。仅新增、仅删除、二进制或超大变更无法生成挑战。</p></section>`;
}
export async function repoEvent(act, i, render) {
  if (["online", "offline", "cancelRepo"].includes(act)) {
    leaveRepo();
    r.local = act === "offline";
  } else if (act === "example") {
    r.text = local;
    r.error = null;
  } else if (["fetch", "try", "commit", "parse"].includes(act)) {
    const ctl = new AbortController();
    request = ctl;
    const signal = ctl.signal;
    const file = document.querySelector("#file")?.files[0];
    if (act === "fetch" || act === "try")
      r.address =
        act === "try"
          ? sample
          : document.querySelector("#repoURL").value.trim();
    if (act === "parse") r.text = document.querySelector("#diff").value;
    r.loading = act === "parse" ? "正在读取补丁" : "正在连接 GitHub";
    r.error = null;
    render();
    try {
      if (act === "parse") {
        if (file?.size > 524288)
          throw Error("文件过大，请选择不超过 512 KiB 的补丁。");
        const raw = file
          ? new TextDecoder("utf-8", { fatal: true }).decode(
              await file.arrayBuffer(),
            )
          : r.text;
        if (signal.aborted) return;
        start(raw, file?.name || "本地变更");
      } else if (act === "commit") {
        const c = r.list[i];
        const diff = await commitDiff(c.url, { signal });
        if (signal.aborted) return;
        start(diff, c.title, c.url);
      } else {
        const list = await listCommits(r.address, { signal });
        if (signal.aborted) return;
        r.list = list;
      }
    } catch (e) {
      if (signal.aborted) return;
      r.error = e instanceof TypeError ? "请使用 UTF-8 文本补丁。" : e.message;
    }
    if (signal.aborted) return;
    request = null;
    r.loading = null;
  } else if (act === "quiz" || act === "study") {
    r.phase = act === "study" ? "learn" : "test";
    r.ok = false;
    r.error = null;
  } else if (act === "guess") {
    const expect = boundary(r.cards[r.round]) ? 1 : r.flips[r.round] ? 0 : 1;
    r.ok = i === expect;
    if (!r.ok) {
      r.errors++;
      r.error = "没有匹配这次变化。可以再试一次，或重新走读原始片段。";
    }
  } else if (act === "nextRepo" && r.ok) {
    r.round++;
    r.ok = false;
    r.error = null;
    if (r.round === r.cards.length) r.phase = "done";
  }
  render();
  if (
    ["quiz", "nextRepo", "commit", "study", "cancelRepo", "parse"].includes(act)
  )
    window.scrollTo(0, 0);
  if (act === "guess")
    document
      .querySelector(".feedback,.warning")
      ?.scrollIntoView({ block: "nearest" });
}
