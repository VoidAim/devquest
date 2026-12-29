import { openLab, labPanel, labEvent } from "./lab.js";

import { cases, people, probe, regress } from "./cases.js";
import {
  stats,
  restore,
  fresh,
  begin,
  submit,
  purchase,
  key,
  items,
} from "./progress.js";
import { btn, tool, avatar, link, code, today } from "./ui.js";
import { icon, sprite } from "./icons.js";
import { repoPanel, repoEvent, leaveRepo } from "./practice.js";

const $ = (selector) => document.querySelector(selector),
  app = $("#app"),
  modal = $("#modal");
let state = fresh(),
  view = location.hash === "#training" ? "repo" : "room",
  tipTimer,
  audio,
  warning = "",
  selection = null,
  tab = 0,
  check = null,
  reward = null;
let stored = null;
try {
  stored = localStorage.getItem(key);
  if (stored) state = restore(stored);
} catch {
  warning = "存档无法读取，本次从头开始。";
}
function write() {
  try {
    const json = JSON.stringify(state);
    localStorage.setItem(key, json);
    stored = json;
    warning = "";
  } catch {
    warning = "浏览器禁止保存，进度只在本次打开期间有效。";
  }
}
function sound(tone = 520) {
  if (!state.audio) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume().catch(() => {});
    const o = audio.createOscillator(),
      g = audio.createGain(),
      t = audio.currentTime;
    o.type = "triangle";
    o.frequency.setValueAtTime(tone, t);
    o.frequency.exponentialRampToValueAtTime(tone * 0.68, t + 0.08);
    g.gain.setValueAtTime(0.07, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.115);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + 0.12);
  } catch {
    state.audio = false;
    say("当前浏览器不支持提示音");
  }
}
function say(text) {
  clearTimeout(tipTimer);
  const t = $("#toast");
  t.textContent = text;
  t.hidden = false;
  tipTimer = setTimeout(() => {
    t.hidden = true;
  }, 3500);
}
function popup(title, content) {
  modal.innerHTML = `<div class="modalHead"><h2 id="modalTitle">${title}</h2>${tool("close", "close", "关闭")}</div><div class="modalBody">${content}</div>`;
  if (!modal.open) modal.showModal();
  else modal.querySelector("button").focus();
}
function header() {
  const s = stats(state);
  const nav = [
    ["room", "home", "值班室"],
    ["log", "book", "事故档案"],
    ["repo", "repo", "仓库挑战"],
  ];
  return `<header><div class="wrap bar">
 ${btn("room", sprite("logo", 36) + '<span class="wordmark">DevQuest</span><strong>今晚你值班</strong>', "brand")}
 <nav aria-label="主导航">${nav.map(([v, i, t]) => btn(v, icon(i, 18) + t, "nav", (view === "work" || view === "result" ? "room" : view === "lab" ? "log" : view) === v ? 'aria-current="page"' : "")).join("")}</nav>
 <div class="utils">${tool("audio", state.audio ? "volume" : "muted", state.audio ? "关闭音效" : "开启音效")}${tool("settings", "gear", "设置")}</div>
 </div></header>
 <main class="wrap"><div class="profileBar">
 ${btn("profile", avatar(0) + `<span class="player"><span><b class="mono">LV.${s.level}</b> ${s.role}</span><span class="xpRow"><i class="xp" aria-hidden="true"><i style="width:${s.xp / 3}%"></i></i><small>${s.xp} / 300 XP</small></span></span>`, "profile", 'aria-label="查看职业成长"')}
 <div class="wallet">${btn("shop", sprite("coin", 20) + `<span>值班币</span><b>${s.cash}</b>`, "balance", 'aria-label="值班币与工位商店"')}${btn("profile", sprite("stars", 20) + `<span>声望</span><b>${s.rep}</b>`, "balance", 'aria-label="声望与成就"')}</div>
 </div>${warning ? `<p role="status" class="warning">${warning}</p>` : ""}`;
}
const action = (name, label) => btn(name, label + icon("arrow", 20), "primary");
function room() {
  const a = state.active,
    id = a?.id ?? Math.min(2, state.completed),
    c = cases[id],
    done = !a && state.completed === 3;
  const person = done ? 3 : c.who;
  const affix = state.completed > id ? "重玩中" : a ? "调查中" : "紧急工单";
  const rewards = state.bought
    .map(
      (k) =>
        `<span class="decor decor${k}" title="${items[k].name}">${sprite(items[k].icon, k === 1 ? 23 : 37)}</span>`,
    )
    .join("");
  return `<section class="stage" aria-label="夜班办公室">
 <div class="office ${done ? "dawn" : ""}">
 <div class="clock"><b>${done ? "06:00" : c.clock}</b><i></i>${icon("rain", 21)}<span>${done ? "雨后清晨" : "雨夜"}</span></div>
 ${btn("log", icon("book", 15), "pin board", 'title="查看事故档案" aria-label="告示板"')}
 ${btn(done ? "summary" : "start:" + id, done ? icon("check", 18) : "!", "ping", `aria-label="${done ? "查看交班记录" : "打开电脑处理工单"}"`)}
 ${btn("cat", "<span>摸摸猫</span>", "cat", 'aria-label="摸摸猫"')}
 ${rewards}${state.badges.every(Boolean) ? '<span class="heart" title="奶糖的认可"><svg viewBox="0 0 11 10" width="27" shape-rendering="crispEdges"><path fill="#ff7489" d="M1 1h4v1h1V1h4v1h1v4h-1v1H9v1H8v1H7v1H4V9H3V8H2V7H1V6H0V2h1Z"/><path fill="white" d="M2 2h2v1H3v1H2Z"/></svg></span>' : ""}
 </div>
 <div class="dialogue">
 ${avatar(person)}
 <div class="speech">
 <div class="speaker"><b>${people[person][0]}</b><span>${people[person][1]}</span><span class="urgency ${done ? "resolved" : ""}">${done ? "交班成功" : affix}</span></div>
 <h1>${done ? "早班来了。今晚，辛苦啦！" : c.line}</h1>
 </div>
 ${action(done ? "summary" : "start:" + id, done ? "查看战报" : a ? "继续调查" : "接单调查")}
 </div>
 </section>
 <div class="sectionTitle"><h2>今夜工单</h2><span><b>${state.completed}</b> / 3 已解决</span></div>
 <ol class="route">${cases
   .map((r, i) => {
     const locked = i > state.completed,
       cleared = i < state.completed,
       current = !done && id === i;
     return `<li class="${current ? "current" : locked ? "locked" : "complete"}">${btn(
       "start:" + i,
       `<span class="badge">${sprite(r.icon, 32)}</span><span class="routeInfo"><small>${r.clock} <em>/</em> ${cleared ? "已解决" : locked ? "待解锁" : a?.id === i ? "调查中" : "待接单"}</small><strong>${r.title}</strong></span>${icon(locked ? "lock" : cleared ? "check" : "next", 18)}`,
       "",
       locked ? "disabled" : "",
     )}</li>`;
   })
   .join("")}</ol>`;
}

const stages = ["复现故障", "验证修复", "交班追问"];
function work() {
  const { id, value, patch } = state.active,
    step = check?.step ?? state.active.step,
    c = cases[id];
  const [, source, src] = c.evidence[tab];
  const question = [c.task, c.fixTask, c.follow][step];
  const options = [c.labels, c.fixes, c.answers][step];
  const prev =
    step === 0
      ? ""
      : `<div class="prior"><b>${icon("check", 17)} 已复现</b>${probe(id, value).msg}${step === 2 ? `<br><b>${icon("check", 17)} 已修复</b>${c.fixes[patch][0]}` : ""}</div>`;
  return `<div class="worktop">${btn("room", icon("back") + " 值班室", "plain")}
 <span>${c.clock} · ${c.team}</span></div>
 <div class="caseTitle">${sprite(c.icon, 36)}<h1>${c.title}</h1> <span>工单 #${today(id)}</span></div>
 <ol class="steps">${stages.map((t, i) => `<li class="${step === i ? "active" : step > i ? "done" : ""}"><span>${step > i ? icon("check", 15) : i + 1}</span> ${t}</li>`).join("")}</ol>
 <div class="workgrid">
 <section class="evidence">
 <div class="person">${avatar(c.who)}<div><strong>${people[c.who][0]} <small>${people[c.who][1]}</small></strong><p>${c.description}</p></div></div>
 <div class="tabs" role="group" aria-label="调查线索">${c.evidence.map(([l], i) => btn("tab:" + i, l, "tab", 'aria-pressed="' + (i === tab) + '"')).join("")}</div>
 <div class="viewer"><div class="filename">${icon("folder", 15)} ${source}</div>${tab === 0 ? `<p class="plainText">${src}</p>` : code(src)}</div>
 <div class="evidenceActions">${btn("ask", icon("chat", 16) + " 问问" + people[c.who][0], "soft")}${link(c.source, c.attribution)}</div>
 ${prev}</section>
 <section class="console">
 <div class="consoleLabel">${icon("code", 20)} ${["故障实验室", "补丁工作台", "技术主管提问"][step]} <small>${step < 2 ? "本地模拟" : "情境变式"}</small></div>
 <h2 id="question" tabindex="-1">${question}</h2>
 ${step === 0 ? `<p class="desc">${c.prompt}</p>` : ""}
 <div class="options ${step === 0 ? "compact" : ""}">${options
   .map((opt, i) => {
     const checked = selection === i,
       attr = 'aria-pressed="' + checked + '" ' + (check?.ok ? "disabled" : "");
     const title =
       step === 1 ? `<span>${opt[0]}<code>${opt[1]}</code></span>` : opt;
     return btn(
       "pick:" + i,
       (step !== 0 ? `<i>${String.fromCharCode(65 + i)}</i>` : "") + title,
       "option",
       attr,
     );
   })
   .join("")}</div>
 ${id === 2 && step === 0 ? timeline(selection === 1) : ""}
 <div id="response" aria-live="polite">${check ? feedback(check) : ""}</div>
 <div class="submit">${check?.ok ? action("advance", step === 0 ? "去验证修复" : "接受追问") : btn("submit", icon("run") + ["运行模拟", "运行回归测试", "确认回答"][step], "primary", selection === null ? "disabled" : "")}</div>
 </section>
 </div>`;
}
function timeline(late) {
  return `<div class="sequence"><span>发起写入</span>${!late ? "<b>写完</b>" : ""}<span>读 1</span><span>读 2</span><span>读 3</span>${late ? "<b>写完</b>" : ""}<span>读 4 ?</span></div>`;
}
function feedback({ ok, msg, rows, step }) {
  let body = "";
  if (step === 0)
    body = `<dl class="readout">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
  if (step === 1)
    body = `<table><thead><tr><th>用例</th><th>预期</th><th>实际</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${r.label}</td><td>${r.expected}</td><td class="${r.pass ? "green" : "red"}">${r.value} ${icon(r.pass ? "check" : "close", 14)}</td></tr>`).join("")}</tbody></table>`;
  const label =
    step === 0
      ? ok
        ? "故障已复现"
        : "还没触发故障"
      : step === 1
        ? rows.filter((r) => r.pass).length + " / " + rows.length + " 用例通过"
        : "再想一想";
  return `${body}<div class="feedback ${ok ? "good" : "bad"}" tabindex="-1"><b>${label}</b><p>${msg}</p></div>`;
}
function history() {
  return `<section class="records page"><h1>事故档案</h1><p>${state.completed === 0 ? "解决工单后，这里会记录你的修复思路和回归结果。" : "通关后可手动修复。三项全过可解锁奶糖的爱心。重玩不重复发奖。"}</p>
 ${cases
   .map((c, i) => {
     const cleared = state.completed > i;
     return `<article><div class="row">${sprite(c.icon, 32)}<div><small>${c.clock} · ${c.team}</small><h2>${c.title}</h2></div>
 ${btn("start:" + i, cleared ? "重玩" : i === state.completed ? "去调查" : "未解锁", "soft", i > state.completed ? "disabled" : "")}</div>
 ${cleared ? `<p>${c.takeaway}</p><div class="meta"><span>${c.skill} · ${state.mistakes[i]} 次未通过</span>${link(c.source, c.attribution)}</div>${btn("lab:" + i, icon("code") + (state.badges[i] ? "手动修复 · 已通过" : "手动修复"), "soft labGo")}` : ""}</article>`;
   })
   .join("")}
 ${state.completed === 3 ? action("summary", "查看夜班战报") : ""}</section>`;
}
function result() {
  const c = cases[reward.id],
    s = stats(state);
  return `<section class="victory page">
 ${sprite("cup", 64)}<h1>${reward.first ? "工单解决，晋升为" + s.role + "！" : "复盘完成！"}</h1>
 <h2>${c.title} · ${c.skill}</h2><p>${c.takeaway}</p>
 <div class="gain">${reward.first ? `<b>+100 XP</b><b>${sprite("coin", 20)} +${c.cash}</b><b>${sprite("stars", 20)} +${c.reputation}</b>` : "重玩不重复发放奖励"}</div>
 <div class="choices">${btn("lab:" + reward.id, "手动修复加练", "soft")}${state.completed === 3 ? action("summary", "交班结算") : action("room", "返回值班室")}</div>
 </section>`;
}
function modalProfile() {
  const s = stats(state);
  popup(
    "职业成长",
    `<div class="row">${avatar(0)}<div><b>LV.${s.level} · ${s.role}</b><p>${s.xp} XP · ${s.rep} 声望</p></div></div>
 <p>每解决一个新工单增加 100 XP，晋升一级。值班币可以布置办公室。</p>${cases.map((c, i) => `<div class="item">${sprite(c.icon)}<b>${c.skill}</b>${i < state.completed ? "已掌握" : icon("lock", 16)}</div>`).join("")}${btn("shop", "打开工位商店", "primary")}`,
  );
}
function summary() {
  if (state.completed !== 3) return;
  popup(
    "夜班战报",
    `<div class="report">${sprite("cup", 44)}<h3>LV.4 · 值班负责人</h3><p>23:47 — 06:00 · 已解决 3 / 3</p></div>
 ${cases.map((c, i) => `<div class="item">${sprite(c.icon)}<b>${c.skill}</b><small>${state.mistakes[i]} 次未通过${state.hints[i] ? " · 求助过" : ""}</small></div>`).join("")}
 <p>尝试次数累计包含重玩。战报只记录本设备游戏进度。</p><div class="choices">${btn("download", "保存战报", "soft")}${action("repo", "试试自己的仓库")}</div>`,
  );
}
function shop() {
  popup(
    "工位商店",
    `<p>余额 ${stats(state).cash} 值班币。兑换后自动摆放在工位上，所有物品仅在游戏内使用。</p>${items.map((x, i) => `<div class="item">${sprite(x.icon, 34)}<b>${x.name}</b>${btn("buy:" + i, state.bought.includes(i) ? "已摆放" : sprite("coin", 16) + x.price, "soft", state.bought.includes(i) || stats(state).cash < x.price ? "disabled" : "")}</div>`).join("")}`,
  );
}
function settings() {
  popup(
    "设置",
    `<div class="item"><b>操作音效</b>${btn("audio", state.audio ? "已开启" : "已关闭", "soft")}</div>
 <p>存档仅保存在当前浏览器。仓库挑战只在本次页面中处理，离开挑战即清空。未开启数据统计。</p>
 <details><summary>玩法与来源</summary><p>查看线索，选择能重现故障的输入，测试补丁，再完成一次条件变化的追问。游戏内职位、时间、币和同事均为虚构。案例为原项目的简化模型，不连接生产服务。</p>
 ${cases.map((c) => `<p>${link(c.source, c.title + " · " + c.attribution)}</p>`).join("")}<p>原创场景及头像由 AI 生成。Silkscreen 与缝合像素字体采用 SIL OFL 授权。</p></details>
 <div class="choices">${btn("confirmReset", "清空存档", "danger")}${btn("close", "完成", "soft")}</div>`,
  );
}
function draw(keep = false) {
  const pos = scrollY;
  app.innerHTML =
    header() +
    (view === "room"
      ? room()
      : view === "work"
        ? work()
        : view === "log"
          ? history()
          : view === "lab"
            ? labPanel()
            : view === "result"
              ? result()
              : repoPanel()) +
    "</main>";
  if (!keep) window.scrollTo(0, 0);
  else window.scrollTo(0, pos);
}
function go(where) {
  if (modal.open) modal.close();
  if (view === "repo" && where !== "repo") leaveRepo();
  view = where;
  check = null;
  selection = null;
  tab = 0;
  draw();
  const first = app.querySelector("h1");
  if (first) {
    first.tabIndex = -1;
    first.focus({ preventScroll: true });
  }
}
function start(i, force = false) {
  if (state.active && state.active.id !== i && !force) {
    popup(
      "切换工单？",
      `<p>当前工单未完成，切换将清除本单的调查步骤。已领取的奖励和其他工单记录会保留。</p><div class="choices">${btn("close", "继续当前工单", "soft")}${action("switch:" + i, "切换工单")}</div>`,
    );
    return;
  }
  if (!begin(state, i)) return;
  write();
  go("work");
}
function evaluate() {
  if (selection == null || check?.ok) return;
  const { id, step } = state.active,
    c = cases[id],
    wasNew = state.completed === id;
  const pick = step === 0 ? c.choices[selection] : selection;
  const ok = submit(state, step, pick);
  write();
  sound(ok ? 920 : 185);
  if (step === 2 && ok) {
    reward = { id, first: wasNew };
    go("result");
    return;
  }
  check = {
    ok,
    step,
    ...(step === 0
      ? probe(id, pick)
      : step === 1
        ? { rows: regress(id, pick), msg: c.fixes[pick][2] }
        : { msg: c.fail }),
  };
  draw(true);
  const el = $(".feedback");
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: "nearest" });
  if (ok) $('[data-act="advance"]').scrollIntoView({ block: "nearest" });
}
function download() {
  const text = [
    "今晚你值班 · DevQuest",
    "在本机完成三个模拟工单 · 累计 300 XP",
    "",
    ...cases.flatMap((c, i) => [
      c.title + " · " + c.skill,
      c.takeaway,
      "未通过 " +
        state.mistakes[i] +
        " 次" +
        (state.hints[i] ? "，曾求助" : ""),
      c.source,
      "",
    ]),
    "游戏复盘，仅供个人练习。",
  ].join("\n");
  const a = document.createElement("a");
  a.download = "DevQuest-夜班战报.txt";
  a.href = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
// Hold the lock for the read, mutation and synchronous save. A stale tab
// must never undo a purchase, completion or reset in another tab.
const mutators = new Set([
  "start",
  "switch",
  "submit",
  "buy",
  "audio",
  "reset",
  "judge",
  "ask",
]);
function dispatch(b) {
  if (!b.isConnected || b.disabled) return;
  const action = b.dataset.act.split(":")[0];
  if (mutators.has(action)) {
    let raw;
    try {
      raw = localStorage.getItem(key);
    } catch {
      raw = stored;
    }
    if (raw !== stored) {
      let latest;
      try {
        latest = raw ? restore(raw) : fresh();
      } catch {
        latest = fresh();
      }
      stored = raw;
      const sameGame =
        JSON.stringify({ ...state, audio: false }) ===
        JSON.stringify({ ...latest, audio: false });
      state = latest;
      if (!sameGame) {
        if (modal.open) modal.close();
        if (view === "repo") {
          // Leave an unsubmitted local patch untouched.
          const head = document.createElement("div");
          head.innerHTML = header() + "</main>";
          $(".profileBar").replaceWith(head.querySelector(".profileBar"));
        } else go("room");
        say("其他标签页已更新存档，已同步最新进度。");
        if (action !== "audio") return;
      }
      $(".utils button").outerHTML = tool(
        "audio",
        state.audio ? "volume" : "muted",
        state.audio ? "关闭音效" : "开启音效",
      );
    }
  }
  handleClick(b);
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-act]");
  if (!b || b.disabled) return;
  let locks;
  try {
    locks = navigator.locks;
  } catch {
    /* Storage may be disabled. */
  }
  if (locks && mutators.has(b.dataset.act.split(":")[0])) {
    let entered = false;
    locks
      .request(key, () => {
        entered = true;
        dispatch(b);
      })
      .catch((error) => {
        if (entered) throw error;
        dispatch(b);
      });
  } else dispatch(b);
});
function handleClick(b) {
  const [act, arg] = b.dataset.act.split(":"),
    i = Number(arg);
  if (act !== "audio" && act !== "submit") sound();
  if (["room", "log", "repo"].includes(act)) {
    if (act === "repo" && view === "repo") {
      modal.close();
      return;
    }
    go(act);
    return;
  }
  if (act === "close") {
    modal.close();
    return;
  }
  if (act === "start" || act === "switch") {
    start(i, act === "switch");
    return;
  }
  if (act === "cat") {
    say(
      [
        "奶糖翻了个身，压住了一张 50 元的发票。",
        "奶糖盯着屏幕。你看到的，就是你要保存的吗？",
        "奶糖趴在回车键上，等写入结束。",
        "天亮了。奶糖终于下班了。",
      ][state.completed],
    );
    return;
  }
  if (act === "profile") {
    modalProfile();
    return;
  }
  if (act === "shop") {
    shop();
    return;
  }
  if (act === "buy") {
    if (purchase(state, i)) {
      write();
      if (view === "repo") {
        $(".wallet .balance b").textContent = stats(state).cash;
      } else draw(true);
      shop();
    }
    return;
  }
  if (act === "settings") {
    settings();
    return;
  }
  if (act === "audio") {
    state.audio = !state.audio;
    sound();
    write();
    $(".utils button").outerHTML = tool(
      "audio",
      state.audio ? "volume" : "muted",
      state.audio ? "关闭音效" : "开启音效",
    );
    if (modal.open) settings();
    else {
      $(".utils button").focus({ preventScroll: true });
      say(state.audio ? "操作音效已开启" : "操作音效已关闭");
    }
    return;
  }
  if (act === "confirmReset") {
    popup(
      "确定清空存档？",
      `<p>本设备的工单进度、奖励和工位装饰都会移除。此操作无法撤销。</p><div class="choices">${btn("close", "取消", "soft")}${btn("reset", "确认清空", "danger")}</div>`,
    );
    return;
  }
  if (act === "reset") {
    state = fresh();
    write();
    leaveRepo();
    go("room");
    say(warning || "已重新开始值班");
    return;
  }
  if (act === "download") {
    download();
    return;
  }
  if (act === "summary") {
    summary();
    return;
  }
  if (act === "lab" && i < state.completed) {
    openLab(i);
    go("lab");
    return;
  }
  if (view === "lab") {
    const focus = labEvent(act, i, state);
    if (act === "judge") write();
    draw(true);
    app
      .querySelector('[data-act="' + focus + '"]')
      ?.focus({ preventScroll: true });
    if (act === "judge") $(".feedback").scrollIntoView({ block: "nearest" });
    return;
  }
  if (view === "repo") {
    repoEvent(act, i, () => {
      if (view === "repo") draw(true);
    });
    return;
  }
  if (view !== "work") return;
  const c = cases[state.active.id];
  if (act === "ask") {
    state.hints[state.active.id] = true;
    write();
    popup(
      "同事来信",
      `<div class="row">${avatar(c.who)}<b>${people[c.who][0]}</b></div><p>${c.hint}</p>${btn("close", "继续排查", "primary")}`,
    );
    return;
  }
  if (act === "pick" || act === "tab") {
    if (act === "pick") {
      selection = i;
      check = null;
    } else tab = i;
    draw(true);
    app
      .querySelector('[data-act="' + b.dataset.act + '"]')
      ?.focus({ preventScroll: true });
    return;
  }
  if (act === "submit") {
    evaluate();
    return;
  }
  if (act === "advance" && check?.ok) {
    check = null;
    selection = null;
    draw(true);
    $("#question").focus({ preventScroll: true });
    $(".console").scrollIntoView({ block: "nearest" });
  }
}
draw();
