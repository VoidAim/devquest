import { cases, probe, regress } from "./cases.js";
export const ranks = ["实习工程师", "初级工程师", "独立工程师", "值班负责人"];
export const items = [
  { name: "桌上小机器人", price: 50, icon: "bot" },
  { name: "窗边星星灯", price: 80, icon: "stars" },
  { name: "夜班金奖杯", price: 150, icon: "cup" },
];
export const key = "devquest:shift:v1";
export function fresh() {
  return {
    version: 1,
    completed: 0,
    badges: [false, false, false],
    mistakes: [0, 0, 0],
    hints: [false, false, false],
    active: null,
    bought: [],
    audio: false,
  };
}
export function stats(s) {
  const rewards = cases.slice(0, s.completed);
  return {
    level: 1 + s.completed,
    role: ranks[s.completed],
    xp: 100 * s.completed,
    cash:
      rewards.reduce((v, c) => v + c.cash, 0) -
      s.bought.reduce((v, k) => v + items[k].price, 0),
    rep: rewards.reduce((v, c) => v + c.reputation, 0),
  };
}
const bounded = (i, max) => Number.isInteger(i) && i >= 0 && i <= max;
export function restore(raw) {
  const obj = JSON.parse(raw);
  if (
    !obj ||
    obj.version !== 1 ||
    !bounded(obj.completed, 3) ||
    typeof obj.audio !== "boolean" ||
    !Array.isArray(obj.hints) ||
    obj.hints.length !== 3 ||
    !obj.hints.every((x) => typeof x === "boolean") ||
    !Array.isArray(obj.mistakes) ||
    obj.mistakes.length !== 3 ||
    !obj.mistakes.every((x) => bounded(x, Number.MAX_SAFE_INTEGER)) ||
    !Array.isArray(obj.bought) ||
    obj.bought.some((x) => !bounded(x, items.length - 1)) ||
    new Set(obj.bought).size !== obj.bought.length ||
    stats(obj).cash < 0
  )
    throw Error("无效存档");
  const s = fresh();
  if (
    Array.isArray(obj.badges) &&
    obj.badges.length === 3 &&
    obj.badges.every(
      (x, i) => typeof x === "boolean" && (!x || i < obj.completed),
    )
  )
    s.badges = obj.badges;

  for (const k of ["completed", "hints", "mistakes", "audio", "bought"])
    s[k] = obj[k];
  if (obj.active !== null) {
    const { id, step, value, patch } = obj.active;
    if (
      !bounded(id, Math.min(2, s.completed)) ||
      !bounded(step, 2) ||
      (step >= 1 && !probe(id, value).hit) ||
      (step >= 2 && !regress(id, patch).every((x) => x.pass))
    )
      throw Error("无效工单");
    s.active = {
      id,
      step,
      value: step >= 1 ? value : null,
      patch: step >= 2 ? patch : null,
    };
  }
  return s;
}
export function begin(s, id) {
  if (!bounded(id, 2) || id > s.completed) return false;
  if (s.active?.id !== id) s.active = { id, step: 0, value: null, patch: null };
  return true;
}
export function submit(s, step, pick) {
  const a = s.active;
  if (!a || step !== a.step) throw Error("请重新打开工单");
  const { id } = a;
  const correct =
    step === 0
      ? probe(id, pick).hit
      : step === 1
        ? regress(id, pick).every((x) => x.pass)
        : cases[id].key === pick;
  if (!correct) {
    s.mistakes[id]++;
    return false;
  }
  if (step === 0) {
    a.value = pick;
    a.step = 1;
  }
  if (step === 1) {
    a.patch = pick;
    a.step = 2;
  }
  if (step === 2) {
    if (s.completed === id) s.completed++;
    s.active = null;
  }
  return true;
}
export function purchase(s, id) {
  if (
    !bounded(id, 2) ||
    s.bought.includes(id) ||
    stats(s).cash < items[id].price
  )
    return false;
  s.bought.push(id);
  return true;
}
