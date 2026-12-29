import { listCommits, commitDiff, makeDrill } from "./repo.js";
import { questionFor } from "./questions.js";
import { training } from "./training.js";
import { esc, btn, link, code, avatar } from "./ui.js";
import { icon, sprite } from "./icons.js";
export { boundary } from "./questions.js";

const sample = "https://github.com/VoidAim/loopquench";
// The newest commit may have no supported hunks. Fetch a real example on
// request and parse it exactly like a commit chosen from the live list.
const example = {
  url: sample + "/commit/f17d95b4919d6a03c36c861afcb9ea3094d83c3e",
  title: "LoopQuench · f17d95b · 测试计时",
};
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
const heading = (title) => `<h1 tabindex="-1">${title}</h1>`;

function deal(card) {
  const q = questionFor(card);
  const order = q.choices.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { card, q, order };
}

function start(cards, title, url, pack, review = false) {
  r = {
    deck: cards.map(deal),
    title,
    url,
    pack,
    review,
    phase: pack === undefined && !review ? "learn" : "test",
    round: 0,
    missed: new Set(),
    errors: 0,
  };
}

function diff(card) {
  const lines = card.before ? card.before.split("\n").map((s) => "- " + s) : [];
  return code(
    lines.concat(card.after.split("\n").map((s) => "+ " + s)).join("\n"),
  );
}
function cardMeta(card, q) {
  return `<div class="patchMeta"><span>${esc(card.file)}${card.line ? " · L" + card.line : ""}</span><b>${q.label}</b></div>`;
}

function learn() {
  const reasoning = r.deck.filter(({ q }) => q.kind !== "recall").length;
  const recall = r.deck.length - reasoning;
  const suggestTraining =
    !reasoning && !r.review && !r.round && !r.missed.size && !r.ok;
  const guide = [
    reasoning
      ? `${reasoning} 道推理题会保留相关代码，只计算题目写明的条件。`
      : "",
    recall ? `${recall} 道记忆题会隐藏差异，请记住加号行。` : "",
  ].join("");
  return `<section class="page practice">${heading("提交走读")}
 <p>${esc(r.title)}</p><p>${guide}</p>
 ${r.deck.map(({ card, q }) => `<article>${cardMeta(card, q)}${card.context ? code(card.context) : ""}${diff(card)}</article>`).join("")}
 ${suggestTraining ? `<p class="fine">这次变更只有记忆题。也可以切换到虚构的「商城发版」训练，练习寻找边界输入。</p>` : ""}
 <div class="choices">${btn("cancelRepo", "换一个补丁", "soft")}${suggestTraining ? btn("warmup:0", "改练模拟推理", "soft") : ""}${primary("quiz", r.round || r.missed.size || r.ok ? "继续挑战" : "开始挑战")}</div></section>`;
}

function quiz() {
  const { card, q, order } = r.deck[r.round];
  const recall = q.kind === "recall";
  const title = r.review
    ? "错题复练"
    : r.pack !== undefined
      ? r.title
      : recall
        ? "片段记忆"
        : "代码推理";
  const last = r.round + 1 === r.deck.length;
  return `<section class="page practice quiz" data-kind="${q.kind}">
 <div class="quizTitle">${heading(esc(title))}<span>${r.round + 1} / ${r.deck.length}</span></div>
 <ol aria-hidden="true" class="meter">${r.deck.map((_, i) => `<li class="${i < r.round || (i === r.round && r.ok) ? "solved" : i === r.round ? "now" : ""}"></li>`).join("")}</ol>
 ${card.story ? `<p>${esc(card.story)}</p>` : ""}
 ${cardMeta(card, q)}
 ${recall ? (card.context ? code(card.context) : "") : diff(card)}
 <h2>${esc(q.prompt)}</h2>
 <div class="options">${order
   .map((n, i) => {
     const selected = r.chosen === n;
     return btn(
       "guess:" + i,
       `<i>${String.fromCharCode(65 + i)}</i><span dir="ltr" class="${recall ? "snippet" : "choiceText"}">${esc(q.choices[n])}</span>${selected ? icon(r.ok ? "check" : "close", 18) : ""}`,
       "option" + (selected ? (r.ok ? " correct" : " incorrect") : ""),
       `aria-pressed="${selected}"${r.ok ? " disabled" : ""}`,
     );
   })
   .join("")}</div>
 ${
   r.ok
     ? `<div class="feedback good" tabindex="-1" role="status"><b>${recall ? "还原正确" : "推演正确"}</b><p>${esc(q.explanation)}</p></div>
 <div class="submit">${primary("nextRepo", last ? "查看结果" : "下一题")}</div>`
     : error()
 }
 <div class="choices">${r.pack === undefined ? btn("study", "重新走读", "soft") : ""}${btn("cancelRepo", "退出挑战", "plain")}</div>
 </section>`;
}

function result() {
  const missed = [...r.missed].map((i) => r.deck[i].q.label);
  const other = r.pack === undefined ? null : (r.pack + 1) % training.length;
  return `<section class="victory page">${sprite("cup", 50)}
 ${heading(r.review ? "错题复练完成" : "仓库挑战完成")}
 <p>${esc(r.title)}</p>
 <h2>首答正确 ${r.deck.length - r.missed.size} / ${r.deck.length}</h2>
 ${missed.length ? `<p>${r.errors} 次答错，已全部订正。<br>建议再练一遍${[...new Set(missed)].join("、")}。</p>` : "<p>本轮全部一次答对。</p>"}
 <p class="fine">仅验证片段练习，独立于主线奖励。</p>
 ${r.url ? link(r.url, "核对原提交") : ""}
 <div class="choices">
 ${btn("room", "回到工位", "plain")}
 ${btn("cancelRepo", "新挑战", "soft")}
 ${missed.length ? primary("retry", `复练错题 · ${missed.length} 题`) : other !== null ? primary("warmup:" + other, "练习" + training[other].title) : ""}
 </div></section>`;
}

export function repoPanel() {
  if (r.phase === "learn") return learn();
  if (r.phase === "test") return quiz();
  if (r.phase === "done") return result();
  if (r.loading)
    return `<section class="page practice" aria-live="polite"><h1>${r.loading}…</h1><p>${r.local ? "文件仅在本页处理。" : "仅匿名读取 GitHub，20 秒后超时。"}</p>${btn("cancelRepo", "取消", "soft")}</section>`;
  if (r.list)
    return `<section class="page practice">${heading("选择一次提交")}<p>${esc(r.address)} · 最近 ${r.list.length} 条</p>
 ${error()}${r.list.map((c, i) => btn("commit:" + i, `<b>${c.id.slice(0, 7)}</b><span>${esc(c.title)}</span>${icon("next")}`, "commit")).join("")}
 ${btn("cancelRepo", "返回导入", "soft")}</section>`;
  return `<section class="page practice">${heading("仓库挑战")}
 <div class="coach">${avatar(3)}<div><h2>夏姐的班前训练</h2><p>选一组模拟变更，推演代码结果。可离线练习，答错随时重试。</p></div></div>
 <div class="training">${training.map((set, i) => btn("warmup:" + i, set.title + " · " + set.cards.length + " 题" + icon("arrow", 18), i ? "soft" : "primary")).join("")}</div>
 <h2>用自己的变更练习</h2>
 <div class="tabs">${btn("online", "公开 GitHub 仓库", "tab", 'aria-pressed="' + !r.local + '"')}${btn("offline", "本地补丁", "tab", 'aria-pressed="' + !!r.local + '"')}</div>
 ${
   r.local
     ? `<p>在本地项目运行 <code>git diff HEAD~1 HEAD</code>，粘贴完整输出或选择 UTF-8 文件，最大 512 KiB。</p>
 <textarea id="diff" spellcheck="false" aria-label="本地补丁" placeholder="在这里粘贴 unified diff">${esc(r.text || "")}</textarea>
 <input id="file" type="file" accept=".patch,.diff,.txt" aria-label="选择补丁文件">
 <p>选中文件时优先读取文件。只在本页解析，不上传、不执行。</p>
 ${error()}<div class="choices">${btn("example", "填入包邮示例", "soft")}${primary("parse", "生成挑战")}</div>`
     : `<label for="repoURL">公开仓库地址</label><input id="repoURL" type="url" placeholder="${sample}" autocomplete="off" value="${esc(r.address || "")}">
 <p>输入地址可匿名读取最近 10 条提交，再选一条。试玩直接读取固定提交 f17d95b。离开挑战即清空。</p>
 ${error()}<div class="choices">${btn("try", "用 LoopQuench 试玩", "soft")}${primary("fetch", "读取提交")}</div>`
 }
 <p class="fine">每份补丁最多 3 题。优先推演可计算的条件，其他短替换可练习记忆。主线进度和奖励不受影响。</p></section>`;
}

export async function repoEvent(act, i, render) {
  if (["online", "offline", "cancelRepo"].includes(act)) {
    leaveRepo();
    r.local = act === "offline";
  } else if (act === "example") {
    r.text = local;
    r.error = null;
  } else if (act === "warmup") {
    const { cards, title } = training[i];
    start(cards, title, undefined, i);
  } else if (act === "retry" && r.phase === "done" && r.missed.size) {
    start(
      [...r.missed].map((n) => r.deck[n].card),
      r.title,
      r.url,
      r.pack,
      true,
    );
  } else if (["fetch", "try", "commit", "parse"].includes(act)) {
    const ctl = new AbortController();
    request = ctl;
    const signal = ctl.signal;
    const file = document.querySelector("#file")?.files[0];
    if (act === "fetch" || act === "try")
      r.address = document.querySelector("#repoURL").value.trim();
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
        start(makeDrill(raw), file?.name || "本地变更");
      } else if (act === "commit" || act === "try") {
        const c = act === "try" ? example : r.list[i];
        const diff = await commitDiff(c.url, { signal });
        if (signal.aborted) return;
        start(makeDrill(diff), c.title, c.url);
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
    if (!r.ok) r.chosen = undefined;
    r.error = null;
  } else if (act === "guess" && r.phase === "test" && !r.ok) {
    const { q, order } = r.deck[r.round];
    r.chosen = order[i];
    r.ok = r.chosen === q.answer;
    r.error = null;
    if (!r.ok) {
      r.errors++;
      r.missed.add(r.round);
      r.error = q.feedback[r.chosen] + " 换个答案再试。";
    }
  } else if (act === "nextRepo" && r.ok) {
    r.round++;
    r.chosen = undefined;
    r.ok = false;
    r.error = null;
    if (r.round === r.deck.length) r.phase = "done";
  }
  render();
  if (act === "guess" || r.error) {
    const note = document.querySelector(
      ".practice .feedback,.practice .warning",
    );
    if (note) {
      if (act === "guess" && !r.ok)
        document
          .querySelector(".quiz .incorrect")
          ?.focus({ preventScroll: true });
      else {
        note.tabIndex = -1;
        note.focus({ preventScroll: true });
      }
      note.scrollIntoView({ block: "nearest" });
    }
    document
      .querySelector('[data-act="nextRepo"]')
      ?.scrollIntoView({ block: "nearest" });
  } else if (
    [
      "warmup",
      "retry",
      "quiz",
      "nextRepo",
      "commit",
      "study",
      "cancelRepo",
      "parse",
      "fetch",
      "try",
    ].includes(act)
  ) {
    window.scrollTo(0, 0);
    document.querySelector("main h1")?.focus({ preventScroll: true });
  } else {
    document
      .querySelector(act === "example" ? "#diff" : '[data-act="' + act + '"]')
      ?.focus({ preventScroll: true });
  }
}
